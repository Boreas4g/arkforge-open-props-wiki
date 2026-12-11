import express from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import crypto from 'node:crypto'
import fs from 'node:fs'
import zlib from 'node:zlib'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db, publicUser, hashPassword, verifyPassword, hashToken, createAccountWithCreator } from './db.js'
import { registerCommunityRoutes, notifySkinOpen } from './community.js'

const app = express()
const port = Number(process.env.API_PORT || 7101)
const here = path.dirname(fileURLToPath(import.meta.url))
app.disable('x-powered-by')
app.use(helmet({
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: false,
  strictTransportSecurity: false,
  originAgentCluster: false,
  contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, imgSrc: ["'self'", 'data:', 'blob:', 'https:'] } },
}))
app.use(express.json({ limit: '4mb' }))

// 文本响应 gzip（无额外依赖；图片等二进制不压缩）
app.use((req, res, next) => {
  const accept = String(req.headers['accept-encoding'] || '')
  if (!accept.includes('gzip')) return next()
  const isApi = req.path.startsWith('/api/')
  const isTextAsset = /.(js|css|html|json|svg)$/.test(req.path)
  if (!isApi && !isTextAsset) return next()
  const chunks = []
  const originalEnd = res.end.bind(res)
  res.write = (chunk, encoding) => {
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding))
    return true
  }
  res.end = (chunk, encoding) => {
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding))
    const body = Buffer.concat(chunks)
    const type = String(res.getHeader('Content-Type') || '')
    if (body.length < 1024 || res.getHeader('Content-Encoding') || !/text|json|javascript|css|svg|xml/i.test(type)) {
      res.removeHeader('Content-Length')
      return originalEnd(body)
    }
    zlib.gzip(body, { level: 6 }, (error, compressed) => {
      if (error) {
        res.removeHeader('Content-Length')
        return originalEnd(body)
      }
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Vary', 'Accept-Encoding')
      res.setHeader('Content-Length', compressed.length)
      originalEnd(compressed)
    })
  }
  next()
})
app.use('/api/auth/code', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false }))

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
const fail = (res, status, message, fields) => res.status(status).json({ error: { message, fields } })
const clean = (value, max = 300) => String(value ?? '').trim().slice(0, max)
function identifierType(value) {
  if (/^1[3-9]\d{9}$/.test(value)) return 'phone'
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'email'
  if (/^[A-Za-z][A-Za-z0-9_.-]{3,31}$/.test(value)) return 'username'
  return null
}
const getUser = (id) => db.prepare('SELECT * FROM users WHERE id=?').get(id)

function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=')
    return [decodeURIComponent(part.slice(0, index)), decodeURIComponent(part.slice(index + 1))]
  }))
}

function sessionFor(req) {
  const token = parseCookies(req).arkforge_session
  if (!token) return null
  const session = db.prepare('SELECT * FROM sessions WHERE token_hash=? AND expires_at>?').get(hashToken(token), Date.now())
  if (!session) return null
  const user = getUser(session.user_id)
  return user ? { ...session, user } : null
}

function adoptVisitorData(userId, visitorKey) {
  if (visitorKey.length < 8) return
  db.transaction(() => {
    const wishes = db.prepare('SELECT id,skin_id FROM wishes WHERE visitor_key=? AND user_id IS NULL').all(visitorKey)
    wishes.forEach(wish => {
      if (db.prepare('SELECT id FROM wishes WHERE skin_id=? AND user_id=?').get(wish.skin_id, userId)) db.prepare('DELETE FROM wishes WHERE id=?').run(wish.id)
      else db.prepare('UPDATE wishes SET user_id=? WHERE id=?').run(userId, wish.id)
    })
    const likes = db.prepare('SELECT id,photo_id FROM photo_likes WHERE visitor_key=? AND user_id IS NULL').all(visitorKey)
    likes.forEach(like => {
      if (db.prepare('SELECT id FROM photo_likes WHERE photo_id=? AND owner_key=?').get(like.photo_id, `user:${userId}`)) db.prepare('DELETE FROM photo_likes WHERE id=?').run(like.id)
      else db.prepare('UPDATE photo_likes SET user_id=?,owner_key=? WHERE id=?').run(userId, `user:${userId}`, like.id)
    })
    db.prepare('UPDATE photo_comments SET user_id=?,owner_key=? WHERE visitor_key=? AND user_id IS NULL').run(userId, `user:${userId}`, visitorKey)
    for (const table of ['notifications', 'return_photos', 'tickets']) db.prepare(`UPDATE ${table} SET user_id=? WHERE visitor_key=? AND user_id IS NULL`).run(userId, visitorKey)
  })()
}

function createSession(res, user, visitorKey = '') {
  adoptVisitorData(user.id, visitorKey)
  const token = crypto.randomBytes(32).toString('base64url')
  db.prepare('INSERT INTO sessions(token_hash,user_id,active_role,expires_at) VALUES (?,?,?,?)').run(hashToken(token), user.id, user.role, Date.now() + 7 * 86400_000)
  res.setHeader('Set-Cookie', `arkforge_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`)
}

function requireAuth(req, res, next) {
  const session = sessionFor(req)
  if (!session) return fail(res, 401, '请先登录后再继续')
  req.session = session
  next()
}

function requireAdmin(req, res, next) {
  const session = sessionFor(req)
  if (!session) return fail(res, 401, '请先登录管理员账号')
  if (session.user.role !== 'admin' || session.active_role !== 'admin') return fail(res, 403, '当前身份没有管理员权限')
  req.session = session
  next()
}

function requireSuperAdmin(req, res, next) {
  const session = sessionFor(req)
  if (!session) return fail(res, 401, '请先登录主管理员账号')
  if (session.user.role !== 'admin' || session.active_role !== 'admin' || !session.user.is_super) return fail(res, 403, '只有主管理员可以管理账号凭据')
  req.session = session
  next()
}

function requireCreator(req, res, next) {
  const session = sessionFor(req)
  if (!session) return fail(res, 401, '请先登录创作者账号')
  if (!['admin', 'creator'].includes(session.user.role) || session.active_role !== 'creator' || !session.user.creator_id) return fail(res, 403, '请切换到创作者身份后再继续')
  req.session = session
  next()
}

function audit(userId, action, entity, entityId = '', detail = '') {
  db.prepare('INSERT INTO audit_logs(user_id,action,entity,entity_id,detail) VALUES (?,?,?,?,?)').run(userId, action, entity, String(entityId), clean(detail, 500))
}

function creatorDto(row) {
  return {
    id: row.id, name: row.name, bio: row.bio, avatar: /^data:/i.test(String(row.avatar || '')) ? `/api/creators/${row.id}/avatar` : row.avatar,
    xhsUrl: row.xhs_url, douyinUrl: row.douyin_url, bilibiliUrl: row.bilibili_url,
    makerworldUrl: row.makerworld_url, wechatQr: row.wechat_qr, wechatId: row.wechat_id, qq: row.qq,
    username: row.username || '', email: row.email || '', phone: row.phone || '', role: row.role || 'creator',
  }
}

function bootstrapData(visitorKey = '', userId = null) {
  const operators = db.prepare('SELECT * FROM operators').all()
  const skins = db.prepare('SELECT * FROM skins ORDER BY sort_order').all()
  const props = db.prepare(`SELECT p.*,c.name AS creator_name,c.avatar AS creator_avatar FROM props p JOIN creators c ON c.id=p.creator_id ORDER BY p.updated_at DESC`).all()
  const wishCounts = db.prepare('SELECT skin_id,COUNT(*) AS count FROM wishes GROUP BY skin_id').all()
  const wished = userId ? db.prepare('SELECT skin_id FROM wishes WHERE user_id=?').all(userId) : visitorKey ? db.prepare('SELECT skin_id FROM wishes WHERE visitor_key=?').all(visitorKey) : []
  const creators = db.prepare(`SELECT c.*,u.username,u.email,u.phone,u.role FROM creators c LEFT JOIN users u ON u.id=c.user_id ORDER BY c.id`).all()
  const wishMap = new Map(wishCounts.map(row => [row.skin_id, row.count]))
  const propsBySkin = new Map()
  props.forEach(prop => {
    const dto = {
      id: prop.id, skinId: prop.skin_id, creatorId: prop.creator_id, creatorName: prop.creator_name,
      title: prop.title, type: prop.type, category: prop.category, url: prop.url,
      extractionCode: prop.extraction_code, description: prop.description, isDemo: Boolean(prop.is_demo),
      updatedAt: prop.updated_at,
    }
    if (!propsBySkin.has(prop.skin_id)) propsBySkin.set(prop.skin_id, [])
    propsBySkin.get(prop.skin_id).push(dto)
  })
  const skinsByOperator = new Map()
  skins.forEach(skin => {
    const skinProps = propsBySkin.get(skin.id) || []
    const dto = {
      id: skin.id, operatorId: skin.operator_id, name: skin.name, image: skin.image, avatar: skin.avatar || '',
      sourceUrl: skin.source_url, props: skinProps, wishCount: wishMap.get(skin.id) || 0,
    }
    if (!skinsByOperator.has(skin.operator_id)) skinsByOperator.set(skin.operator_id, [])
    skinsByOperator.get(skin.operator_id).push(dto)
  })
  const operatorDtos = operators.map(op => {
    const opSkins = skinsByOperator.get(op.id) || []
    const openSkins = opSkins.filter(skin => skin.props.length > 0).length
    const projectCount = opSkins.reduce((sum, skin) => sum + skin.props.length, 0)
    const wishCount = opSkins.reduce((sum, skin) => sum + (skin.props.length ? 0 : skin.wishCount), 0)
    return {
      id: op.id, name: op.name, nameEn: op.name_en, rarity: op.rarity,
      profession: op.profession, subProfession: op.sub_profession, faction: op.faction,
      position: op.position, avatar: op.avatar, prtsUrl: op.prts_url, releaseDate: op.release_date || '', skins: opSkins,
      projectCount, openSkins, totalSkins: opSkins.length,
      completion: opSkins.length ? Math.round(openSkins / opSkins.length * 100) : 0, wishCount,
    }
  }).sort((a, b) => b.projectCount - a.projectCount || b.completion - a.completion || a.name.localeCompare(b.name, 'zh-CN'))
  const derivativeIds = new Set(['related-protocol', 'related-originium-slug', 'related-dragon-bubble', 'related-orundum', 'related-tianshiyi', 'related-contingency', 'related-hypergryph', 'related-rhodes-island'])
  const derivativeOrder = ['related-protocol', 'related-originium-slug', 'related-dragon-bubble', 'related-orundum', 'related-tianshiyi', 'related-contingency', 'related-hypergryph', 'related-rhodes-island']
  const archiveOperators = operatorDtos.filter(operator => !derivativeIds.has(operator.id))
  const derivatives = derivativeOrder.map(id => operatorDtos.find(operator => operator.id === id)).filter(Boolean)
  return {
    operators: archiveOperators,
    derivatives,
    creators: creators.map(creatorDto),
    wishedSkinIds: wished.map(row => row.skin_id),
    stats: {
      operators: archiveOperators.length,
      skins: archiveOperators.reduce((sum, operator) => sum + operator.totalSkins, 0),
      projects: props.length, creators: creators.length,
      wishes: db.prepare('SELECT COUNT(*) AS count FROM wishes').get().count,
    },
  }
}

function validExternalLink(type, value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    if (type === 'makerworld') return /(^|\.)makerworld\.com(\.cn)?$/.test(url.hostname)
    return url.hostname === 'pan.baidu.com'
  } catch { return false }
}

function validateProp(body) {
  const data = {
    skinId: clean(body.skinId, 160), creatorId: Number(body.creatorId), title: clean(body.title, 100),
    type: body.type === 'baidu' ? 'baidu' : 'makerworld', url: clean(body.url, 1000),
    category: body.category === 'weapon' ? 'weapon' : 'accessory',
    extractionCode: clean(body.extractionCode, 20), description: clean(body.description, 800),
  }
  if (!['weapon', 'accessory'].includes(data.category)) return { error: '请选择武器或配饰分类' }
  if (!db.prepare('SELECT id FROM skins WHERE id=?').get(data.skinId)) return { error: '请选择有效的干员形态' }
  if (!db.prepare('SELECT id FROM creators WHERE id=?').get(data.creatorId)) return { error: '请选择有效的创作者' }
  if (data.title.length < 2) return { error: '道具名称至少需要 2 个字符' }
  if (!validExternalLink(data.type, data.url)) return { error: data.type === 'makerworld' ? '请输入有效的 MakerWorld HTTPS 链接' : '请输入有效的百度网盘 HTTPS 链接' }
  return { data }
}

function overview(session) {
  const isAdmin = session.active_role === 'admin'
  const creatorWhere = isAdmin ? '' : 'WHERE p.creator_id=' + Number(session.user.creator_id)
  const recent = db.prepare(`SELECT p.*,c.name AS creator_name,s.name AS skin_name,o.name AS operator_name,o.avatar AS operator_avatar FROM props p JOIN creators c ON c.id=p.creator_id JOIN skins s ON s.id=p.skin_id JOIN operators o ON o.id=s.operator_id ${creatorWhere} ORDER BY p.updated_at DESC LIMIT 500`).all()
  const logs = isAdmin ? db.prepare(`SELECT a.*,u.display_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 12`).all() : []
  return {
    props: recent.map(row => ({ id: row.id, title: row.title, type: row.type, category: row.category, url: row.url, extractionCode: row.extraction_code, description: row.description, skinId: row.skin_id, creatorId: row.creator_id, creatorName: row.creator_name, skinName: row.skin_name, operatorName: row.operator_name, operatorAvatar: row.operator_avatar, updatedAt: row.updated_at })),
    logs: logs.map(row => ({ id: row.id, action: row.action, entity: row.entity, detail: row.detail, displayName: row.display_name, createdAt: row.created_at })),
  }
}

app.get('/api/health', (req, res) => res.json({ data: { ok: true, database: 'sqlite', time: new Date().toISOString() } }))
app.get('/api/bootstrap', (req, res) => { res.setHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=60'); res.json({ data: bootstrapData(clean(req.headers['x-visitor-id'], 100), sessionFor(req)?.user.id || null) }) })
app.get('/api/auth/me', (req, res) => {
  const session = sessionFor(req)
  res.json({ data: session ? publicUser(session.user, session.active_role) : null })
})

app.post('/api/auth/code', (req, res) => {
  const identifier = clean(req.body.identifier, 160).toLowerCase()
  const purpose = req.body.purpose === 'register' ? 'register' : 'login'
  if (!['phone', 'email'].includes(identifierType(identifier))) return fail(res, 422, '验证码仅支持手机号或邮箱；用户名请使用密码登录')
  const code = String(crypto.randomInt(100000, 1000000))
  db.prepare('INSERT INTO verification_codes(identifier,purpose,code_hash,expires_at) VALUES (?,?,?,?)').run(identifier, purpose, hashToken(code), Date.now() + 5 * 60_000)
  const response = { sent: true, expiresIn: 300, channel: identifierType(identifier), delivery: 'development' }
  if (process.env.NODE_ENV !== 'production') response.devCode = code
  res.json({ data: response })
})

function consumeCode(identifier, purpose, code) {
  const row = db.prepare('SELECT * FROM verification_codes WHERE identifier=? AND purpose=? AND consumed_at IS NULL AND expires_at>? ORDER BY id DESC LIMIT 1').get(identifier, purpose, Date.now())
  if (!row || row.code_hash !== hashToken(code)) return false
  db.prepare('UPDATE verification_codes SET consumed_at=? WHERE id=?').run(Date.now(), row.id)
  return true
}

app.post('/api/auth/register', (req, res) => {
  const identifier = clean(req.body.identifier, 160).toLowerCase()
  const channel = identifierType(identifier)
  const code = clean(req.body.code, 6)
  const password = String(req.body.password || '')
  const displayName = clean(req.body.displayName, 30)
  if (!['phone', 'email'].includes(channel)) return fail(res, 422, '注册请使用有效的手机号或邮箱；用户名账号由管理员创建')
  if (displayName.length < 2) return fail(res, 422, '昵称至少需要 2 个字符')
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return fail(res, 422, '密码至少 8 位，且同时包含字母和数字')
  const existing = db.prepare(`SELECT id FROM users WHERE ${channel}=?`).get(identifier)
  if (existing) return fail(res, 409, '该手机号或邮箱已经注册，请直接登录')
  if (!consumeCode(identifier, 'register', code)) return fail(res, 422, '验证码错误或已过期，请重新获取')
  const result = db.prepare(`INSERT INTO users(${channel},password_hash,display_name,role) VALUES (?,?,?,'user')`).run(identifier, hashPassword(password), displayName)
  const user = getUser(result.lastInsertRowid)
  createSession(res, user, clean(req.headers['x-visitor-id'], 100))
  res.status(201).json({ data: publicUser(user) })
})

app.post('/api/auth/login', (req, res) => {
  const identifier = clean(req.body.identifier, 160).toLowerCase()
  const channel = identifierType(identifier)
  if (!channel) return fail(res, 422, '请输入有效的用户名、手机号或邮箱')
  const user = db.prepare(`SELECT * FROM users WHERE ${channel}=? ${channel === 'username' ? 'COLLATE NOCASE' : ''}`).get(identifier)
  if (!user) return fail(res, 401, '账号不存在，请检查输入或先注册')
  if (req.body.mode === 'code') {
    if (channel === 'username') return fail(res, 422, '用户名请使用密码登录')
    if (!consumeCode(identifier, 'login', clean(req.body.code, 6))) return fail(res, 422, '验证码错误或已过期')
  } else if (!verifyPassword(String(req.body.password || ''), user.password_hash)) {
    return fail(res, 401, '密码不正确，请重试')
  }
  createSession(res, user, clean(req.headers['x-visitor-id'], 100))
  res.json({ data: publicUser(user) })
})

app.post('/api/auth/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE id=?').run(req.session.id)
  res.setHeader('Set-Cookie', 'arkforge_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0')
  res.json({ data: null })
})

app.post('/api/auth/switch', requireAuth, (req, res) => {
  const role = req.body.role === 'creator' ? 'creator' : 'admin'
  if (req.session.user.role !== 'admin') return fail(res, 403, '只有管理员可以切换管理身份')
  if (role === 'creator' && !req.session.user.creator_id) return fail(res, 422, '该管理员尚未关联创作者档案')
  db.prepare('UPDATE sessions SET active_role=? WHERE id=?').run(role, req.session.id)
  res.json({ data: publicUser(req.session.user, role) })
})

app.post('/api/wishes/:skinId/claims', (req, res) => {
  const skinId = clean(req.params.skinId, 160)
  const kind = req.body.kind === 'commission' ? 'commission' : 'claim'
  const contact = clean(req.body.contact, 160)
  const message = clean(req.body.message, 800)
  if (!db.prepare('SELECT id FROM skins WHERE id=?').get(skinId)) return fail(res, 404, '未找到该皮肤')
  if (contact.length < 2) return fail(res, 422, '请填写可联系到你的方式（QQ / 微信 / 邮箱）')
  const session = sessionFor(req)
  const visitorKey = clean(req.headers['x-visitor-id'], 100)
  const result = db.prepare('INSERT INTO wish_claims(skin_id,kind,contact,message,visitor_key,user_id) VALUES (?,?,?,?,?,?)').run(skinId, kind, contact, message, visitorKey, session?.user.id || null)
  res.status(201).json({ data: { id: result.lastInsertRowid, kind, message: kind === 'claim' ? '认领信息已记录，我们会与您联系' : '接单意向已记录，我们会与您联系' } })
})

app.post('/api/wishes/:skinId', (req, res) => {
  const skinId = clean(req.params.skinId, 160)
  const visitorKey = clean(req.headers['x-visitor-id'], 100)
  if (visitorKey.length < 8) return fail(res, 422, '访客标识无效，请刷新页面')
  if (!db.prepare('SELECT id FROM skins WHERE id=?').get(skinId)) return fail(res, 404, '未找到该干员形态')
  const session = sessionFor(req)
  const existing = session ? db.prepare('SELECT id FROM wishes WHERE skin_id=? AND user_id=?').get(skinId, session.user.id) : db.prepare('SELECT id FROM wishes WHERE skin_id=? AND visitor_key=?').get(skinId, visitorKey)
  if (existing) db.prepare('DELETE FROM wishes WHERE id=?').run(existing.id)
  else db.prepare('INSERT INTO wishes(skin_id,visitor_key,user_id) VALUES (?,?,?)').run(skinId, visitorKey, session?.user.id || null)
  const count = db.prepare('SELECT COUNT(*) AS count FROM wishes WHERE skin_id=?').get(skinId).count
  res.json({ data: { skinId, wished: !existing, count } })
})

app.get('/api/studio/overview', requireAuth, (req, res) => {
  if (!['admin', 'creator'].includes(req.session.active_role)) return fail(res, 403, '当前账号没有工作台权限')
  res.json({ data: overview(req.session) })
})

function updateCreatorProfile(req, res, creatorId) {
  const current = db.prepare('SELECT * FROM creators WHERE id=?').get(creatorId)
  if (!current) return fail(res, 404, '创作者档案不存在')
  const fields = {
    name: clean(req.body.name ?? current.name, 40), bio: clean(req.body.bio ?? current.bio, 500),
    avatar: clean(req.body.avatar ?? current.avatar, 3_000_000),
    xhs_url: clean(req.body.xhsUrl ?? current.xhs_url, 600), douyin_url: clean(req.body.douyinUrl ?? current.douyin_url, 600),
    bilibili_url: clean(req.body.bilibiliUrl ?? current.bilibili_url, 600), makerworld_url: clean(req.body.makerworldUrl ?? current.makerworld_url, 600),
    wechat_id: clean(req.body.wechatId ?? current.wechat_id, 80),
    wechat_qr: clean(req.body.wechatQr ?? current.wechat_qr, 3_000_000), qq: clean(req.body.qq ?? current.qq, 20),
  }
  if (fields.name.length < 2) return fail(res, 422, '创作者名称至少需要 2 个字符')
  for (const key of ['xhs_url', 'douyin_url', 'bilibili_url', 'makerworld_url']) {
    if (fields[key] && !/^https:\/\//.test(fields[key])) return fail(res, 422, '社交账号链接必须使用 HTTPS')
  }
  for (const key of ['avatar', 'wechat_qr']) {
    if (fields[key] && fields[key].startsWith('data:') && !/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(fields[key])) return fail(res, 422, '仅支持 PNG、JPG、WebP 或 SVG 图片')
  }
  db.prepare(`UPDATE creators SET name=?,bio=?,avatar=?,xhs_url=?,douyin_url=?,bilibili_url=?,makerworld_url=?,wechat_id=?,wechat_qr=?,qq=? WHERE id=?`).run(...Object.values(fields), creatorId)
  audit(req.session.user.id, '更新资料', 'creator', creatorId, fields.name)
  res.json({ data: creatorDto(db.prepare('SELECT c.*,u.username,u.email,u.phone,u.role FROM creators c LEFT JOIN users u ON u.id=c.user_id WHERE c.id=?').get(creatorId)) })
}

app.patch('/api/creator/profile', requireCreator, (req, res) => updateCreatorProfile(req, res, req.session.user.creator_id))
app.patch('/api/admin/creators/:id', requireAdmin, (req, res) => updateCreatorProfile(req, res, Number(req.params.id)))

function newAccountInput(body) {
  const username = clean(body.username, 32) || null
  const email = clean(body.email, 160).toLowerCase() || null
  const phone = clean(body.phone, 20) || null
  const password = String(body.password || '')
  const displayName = clean(body.displayName || body.name, 40)
  if (username && identifierType(username) !== 'username') return { error: '用户名需为 4–32 位字母、数字或 _ . -' }
  if (email && identifierType(email) !== 'email') return { error: '邮箱格式不正确' }
  if (phone && identifierType(phone) !== 'phone') return { error: '手机号格式不正确' }
  if (!username && !email && !phone) return { error: '请至少填写用户名、邮箱或手机号中的一项' }
  if (displayName.length < 2 || password.length < 6) return { error: '请填写昵称，密码至少 6 位' }
  if (username && db.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE').get(username)) return { error: '用户名已被使用' }
  if ((email && db.prepare('SELECT id FROM users WHERE email=?').get(email)) || (phone && db.prepare('SELECT id FROM users WHERE phone=?').get(phone))) return { error: '邮箱或手机号已被使用' }
  return { username, email, phone, password, displayName }
}

app.post('/api/admin/admins', requireAdmin, (req, res) => {
  const input = newAccountInput(req.body)
  if (input.error) return fail(res, 422, input.error)
  const result = createAccountWithCreator({ ...input, role: 'admin', creatorName: clean(req.body.creatorName, 40) || input.displayName, bio: '由管理员创建的子管理员与创作者账号。' })
  audit(req.session.user.id, '创建子管理员', 'user', result.userId, input.displayName)
  res.status(201).json({ data: { ...result, message: '子管理员已创建，并已关联创作者身份' } })
})

app.post('/api/admin/creators', requireAdmin, (req, res) => {
  const input = newAccountInput(req.body)
  if (input.error) return fail(res, 422, input.error)
  const result = createAccountWithCreator({ ...input, creatorName: input.displayName, bio: clean(req.body.bio, 500) })
  audit(req.session.user.id, '创建创作者', 'creator', result.creatorId, input.displayName)
  res.status(201).json({ data: { ...result, message: '创作者账号已创建' } })
})

app.get('/api/admin/accounts', requireSuperAdmin, (req, res) => {
  const accounts = db.prepare('SELECT id,username,email,phone,display_name,role,is_super,creator_id,created_at FROM users ORDER BY id').all().map(user => ({
    id: user.id, username: user.username, email: user.email, phone: user.phone,
    displayName: user.display_name, role: user.role, isSuper: Boolean(user.is_super),
    creatorId: user.creator_id, createdAt: user.created_at,
  }))
  res.json({ data: accounts })
})

app.patch('/api/admin/accounts/:id/credentials', requireSuperAdmin, (req, res) => {
  const id = Number(req.params.id)
  const current = db.prepare('SELECT * FROM users WHERE id=?').get(id)
  if (!current) return fail(res, 404, '账号不存在')
  const username = clean(req.body.username ?? current.username, 32) || null
  const email = clean(req.body.email ?? current.email, 160).toLowerCase() || null
  const phone = clean(req.body.phone ?? current.phone, 20) || null
  const displayName = clean(req.body.displayName ?? current.display_name, 40)
  const password = String(req.body.password || '')
  if (username && identifierType(username) !== 'username') return fail(res, 422, '用户名格式不正确')
  if (email && identifierType(email) !== 'email') return fail(res, 422, '邮箱格式不正确')
  if (phone && identifierType(phone) !== 'phone') return fail(res, 422, '手机号格式不正确')
  if (!username && !email && !phone) return fail(res, 422, '至少保留一种登录方式')
  if (displayName.length < 2) return fail(res, 422, '昵称至少需要 2 个字符')
  if (password && password.length < 6) return fail(res, 422, '新密码至少 6 位')
  if (username && db.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE AND id!=?').get(username, id)) return fail(res, 409, '用户名已被使用')
  if (email && db.prepare('SELECT id FROM users WHERE email=? AND id!=?').get(email, id)) return fail(res, 409, '邮箱已被使用')
  if (phone && db.prepare('SELECT id FROM users WHERE phone=? AND id!=?').get(phone, id)) return fail(res, 409, '手机号已被使用')
  db.prepare('UPDATE users SET username=?,email=?,phone=?,display_name=? WHERE id=?').run(username, email, phone, displayName, id)
  if (password) db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password), id)
  audit(req.session.user.id, '修改账号凭据', 'user', id, username || email || phone)
  res.json({ data: { id, message: '账号凭据已更新' } })
})

function createProp(req, res, adminMode) {
  const parsed = validateProp({ ...req.body, creatorId: adminMode ? req.body.creatorId : req.session.user.creator_id })
  if (parsed.error) return fail(res, 422, parsed.error)
  const p = parsed.data
  const previousCount = db.prepare('SELECT COUNT(*) AS count FROM props WHERE skin_id=?').get(p.skinId).count
  const result = db.prepare(`INSERT INTO props(skin_id,creator_id,title,type,category,url,extraction_code,description,is_demo,updated_at) VALUES (?,?,?,?,?,?,?,?,0,CURRENT_TIMESTAMP)`).run(p.skinId, p.creatorId, p.title, p.type, p.category, p.url, p.extractionCode, p.description)
  if (previousCount === 0) notifySkinOpen(db, p.skinId, p.title)
  audit(req.session.user.id, '新增道具', 'prop', result.lastInsertRowid, p.title)
  res.status(201).json({ data: { id: Number(result.lastInsertRowid), message: '开源道具已发布' } })
}

function updateProp(req, res, adminMode) {
  const id = Number(req.params.id)
  const current = db.prepare('SELECT * FROM props WHERE id=?').get(id)
  if (!current) return fail(res, 404, '道具不存在或已删除')
  if (!adminMode && current.creator_id !== req.session.user.creator_id) return fail(res, 403, '只能修改自己发布的道具')
  const parsed = validateProp({
    skinId: req.body.skinId ?? current.skin_id, creatorId: adminMode ? (req.body.creatorId ?? current.creator_id) : current.creator_id,
    title: req.body.title ?? current.title, type: req.body.type ?? current.type, category: req.body.category ?? current.category, url: req.body.url ?? current.url,
    extractionCode: req.body.extractionCode ?? current.extraction_code, description: req.body.description ?? current.description,
  })
  if (parsed.error) return fail(res, 422, parsed.error)
  const p = parsed.data
  db.prepare(`UPDATE props SET skin_id=?,creator_id=?,title=?,type=?,category=?,url=?,extraction_code=?,description=?,is_demo=0,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(p.skinId, p.creatorId, p.title, p.type, p.category, p.url, p.extractionCode, p.description, id)
  audit(req.session.user.id, '更新道具', 'prop', id, p.title)
  res.json({ data: { id, message: '道具信息已更新' } })
}

function deleteProp(req, res, adminMode) {
  const id = Number(req.params.id)
  const current = db.prepare('SELECT * FROM props WHERE id=?').get(id)
  if (!current) return fail(res, 404, '道具不存在或已删除')
  if (!adminMode && current.creator_id !== req.session.user.creator_id) return fail(res, 403, '只能删除自己发布的道具')
  db.prepare('DELETE FROM props WHERE id=?').run(id)
  audit(req.session.user.id, '删除道具', 'prop', id, current.title)
  res.json({ data: { id, message: '道具已删除' } })
}

app.post('/api/admin/props', requireAdmin, (req, res) => createProp(req, res, true))
app.patch('/api/admin/props/:id', requireAdmin, (req, res) => updateProp(req, res, true))
app.delete('/api/admin/props/:id', requireAdmin, (req, res) => deleteProp(req, res, true))
app.post('/api/creator/props', requireCreator, (req, res) => createProp(req, res, false))
app.patch('/api/creator/props/:id', requireCreator, (req, res) => updateProp(req, res, false))
app.delete('/api/creator/props/:id', requireCreator, (req, res) => deleteProp(req, res, false))

registerCommunityRoutes(app, { db, sessionFor, requireAuth, requireAdmin, requireCreator, fail, clean, audit })


app.get('/api/creators/:id/avatar', (req, res) => {
  const row = db.prepare('SELECT id, avatar FROM creators WHERE id=?').get(Number(req.params.id))
  if (!row || !row.avatar) return res.status(404).end()
  if (!/^data:/i.test(row.avatar)) return res.redirect(row.avatar)
  const match = String(row.avatar).match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i)
  if (!match) return res.status(415).end()
  const buffer = Buffer.from(match[2], 'base64')
  res.setHeader('Content-Type', match[1])
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable')
  res.end(buffer)
})

const staticCache = (req, res, next) => {
  if (req.path.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  else if (/^\/(operators|skins|creators|oshi)\//.test(req.path)) res.setHeader('Cache-Control', 'public, max-age=604800')
  next()
}
app.use(staticCache)

const dist = path.join(here, '..', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')))
}
app.use((error, req, res, next) => {
  console.error(error)
  if (res.headersSent) return next(error)
  fail(res, 500, '服务器暂时无法处理请求，请稍后重试')
})

app.listen(port, '0.0.0.0', () => console.log(`ARKforge API listening on http://localhost:${port}`))