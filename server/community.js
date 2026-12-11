export function notify(db, { userId = null, visitorKey, type, title, body = '', operatorId = '', ticketId = null }) {
  if (!visitorKey) return
  db.prepare('INSERT INTO notifications(user_id,visitor_key,type,title,body,operator_id,ticket_id) VALUES (?,?,?,?,?,?,?)').run(userId, visitorKey, type, title, body, operatorId, ticketId)
}

export function notifySkinOpen(db, skinId, propTitle) {
  const wishes = db.prepare('SELECT visitor_key,user_id FROM wishes WHERE skin_id=?').all(skinId)
  if (!wishes.length) return
  const context = db.prepare('SELECT o.id AS operator_id,o.name AS operator_name,s.name AS skin_name FROM skins s JOIN operators o ON o.id=s.operator_id WHERE s.id=?').get(skinId)
  if (!context) return
  wishes.forEach(wish => notify(db, {
    userId: wish.user_id,
    visitorKey: wish.visitor_key,
    type: 'wish-open',
    title: '你许愿的形态已开源',
    body: `${context.operator_name} · ${context.skin_name} 的开源项目「${propTitle}」已上线。`,
    operatorId: context.operator_id,
  }))
}

function notificationDto(row) {
  return { id: row.id, type: row.type, title: row.title, body: row.body, operatorId: row.operator_id, ticketId: row.ticket_id, createdAt: row.created_at, readAt: row.read_at }
}

function publicAuthor(userId, displayName, visitorKey) {
  if (userId && displayName) return { name: displayName, id: `@${displayName}` }
  const suffix = String(visitorKey || '').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'GUEST'
  return { name: '访客', id: `访客·${suffix}` }
}

function photoDto(row) {
  const uploader = publicAuthor(row.user_id, row.uploader_name, row.visitor_key)
  return {
    id: row.id, propId: row.prop_id, title: row.title, operatorId: row.operator_id, operatorName: row.operator_name,
    skinId: row.skin_id, skinName: row.skin_name, creatorId: row.creator_id, creatorName: row.creator_name,
    image: row.image, mime: row.mime, caption: row.caption, status: row.status,
    uploaderId: uploader.id, uploaderName: uploader.name,
    createdAt: row.created_at, reviewedAt: row.reviewed_at, reviewNote: row.review_note,
  }
}

function ticketDto(db, row) {
  const replies = db.prepare('SELECT r.*,u.display_name FROM ticket_replies r JOIN users u ON u.id=r.author_user_id WHERE r.ticket_id=? ORDER BY r.id').all(row.id).map(reply => ({
    id: reply.id, message: reply.message, authorRole: reply.author_role, authorName: reply.display_name, createdAt: reply.created_at,
  }))
  return {
    id: row.id, propId: row.prop_id, title: row.title, operatorId: row.operator_id, operatorName: row.operator_name,
    skinId: row.skin_id, skinName: row.skin_name, creatorId: row.creator_id, creatorName: row.creator_name,
    subject: row.subject, message: row.message, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
    replies,
  }
}

const photoJoin = `SELECT p.*,pr.title,s.id AS skin_id,s.name AS skin_name,o.id AS operator_id,o.name AS operator_name,c.id AS creator_id,c.name AS creator_name,u.display_name AS uploader_name
  FROM return_photos p JOIN props pr ON pr.id=p.prop_id JOIN skins s ON s.id=pr.skin_id JOIN operators o ON o.id=s.operator_id JOIN creators c ON c.id=pr.creator_id LEFT JOIN users u ON u.id=p.user_id`

function withPhotoSocial(db, rows, current) {
  if (!rows.length) return []
  const ids = rows.map(row => row.id)
  const placeholders = ids.map(() => '?').join(',')
  const likeCounts = new Map(db.prepare(`SELECT photo_id,COUNT(*) AS count FROM photo_likes WHERE photo_id IN (${placeholders}) GROUP BY photo_id`).all(...ids).map(row => [row.photo_id, row.count]))
  const commentCounts = new Map(db.prepare(`SELECT photo_id,COUNT(*) AS count FROM photo_comments WHERE photo_id IN (${placeholders}) GROUP BY photo_id`).all(...ids).map(row => [row.photo_id, row.count]))
  const liked = new Set(db.prepare(`SELECT photo_id FROM photo_likes WHERE owner_key=? AND photo_id IN (${placeholders})`).all(current.key, ...ids).map(row => row.photo_id))
  return rows.map(row => ({
    ...photoDto(row), liked: liked.has(row.id),
    likeCount: likeCounts.get(row.id) || 0, commentCount: commentCounts.get(row.id) || 0,
  }))
}

function commentDto(row, current, session) {
  const author = publicAuthor(row.user_id, row.display_name, row.visitor_key)
  return {
    id: row.id, photoId: row.photo_id, body: row.body, createdAt: row.created_at,
    authorId: author.id, authorName: author.name,
    mine: row.owner_key === current.key || session?.active_role === 'admin',
  }
}
const ticketJoin = `SELECT t.*,pr.title,s.id AS skin_id,s.name AS skin_name,o.id AS operator_id,o.name AS operator_name,c.id AS creator_id,c.name AS creator_name
  FROM tickets t JOIN props pr ON pr.id=t.prop_id JOIN skins s ON s.id=pr.skin_id JOIN operators o ON o.id=s.operator_id JOIN creators c ON c.id=t.creator_id`

export function registerCommunityRoutes(app, { db, sessionFor, requireAuth, requireAdmin, requireCreator, fail, clean, audit }) {
  const owner = (req, session) => {
    const visitorKey = clean(req.headers['x-visitor-id'], 100)
    return session ? { field: 'user_id', value: session.user.id, key: `user:${session.user.id}` } : { field: 'visitor_key', value: visitorKey, key: `guest:${visitorKey}` }
  }

  app.get('/api/notifications', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    if (!current.value) return fail(res, 422, '访客标识无效，请刷新页面')
    const items = db.prepare(`SELECT * FROM notifications WHERE ${current.field}=? ORDER BY id DESC LIMIT 50`).all(current.value)
    const unreadCount = db.prepare(`SELECT COUNT(*) AS count FROM notifications WHERE ${current.field}=? AND read_at IS NULL`).get(current.value).count
    res.json({ data: { items: items.map(notificationDto), unreadCount } })
  })

  app.post('/api/notifications/:id/read', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    const result = db.prepare(`UPDATE notifications SET read_at=? WHERE id=? AND ${current.field}=?`).run(Date.now(), Number(req.params.id), current.value)
    if (!result.changes) return fail(res, 404, '通知不存在或无权访问')
    res.json({ data: { id: Number(req.params.id), read: true } })
  })

  app.post('/api/notifications/read-all', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    db.prepare(`UPDATE notifications SET read_at=? WHERE ${current.field}=? AND read_at IS NULL`).run(Date.now(), current.value)
    res.json({ data: { read: true } })
  })

  app.get('/api/photos', (req, res) => {
    const current = owner(req, sessionFor(req))
    const rows = db.prepare(`${photoJoin} WHERE p.status='approved' ORDER BY p.reviewed_at DESC LIMIT 100`).all()
    res.json({ data: withPhotoSocial(db, rows, current) })
  })

  app.get('/api/photos/mine', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    if (!current.value) return fail(res, 422, '访客标识无效，请刷新页面')
    const rows = db.prepare(`${photoJoin} WHERE p.${current.field}=? ORDER BY p.id DESC LIMIT 50`).all(current.value)
    res.json({ data: withPhotoSocial(db, rows, current) })
  })

  app.post('/api/photos', (req, res) => {
    const session = sessionFor(req)
    const propId = Number(req.body.propId)
    const image = String(req.body.image || '')
    const caption = clean(req.body.caption, 300)
    const visitorKey = clean(req.headers['x-visitor-id'], 100)
    if (visitorKey.length < 8) return fail(res, 422, '访客标识无效，请刷新页面')
    if (!db.prepare('SELECT id FROM props WHERE id=?').get(propId)) return fail(res, 404, '开源项目不存在')
    const match = image.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/)
    if (!match) return fail(res, 422, '请上传 PNG、JPG 或 WebP 图片')
    if (image.length > 3_000_000) return fail(res, 413, '图片不能超过约 2 MB，请压缩后上传')
    const mime = match[1] === 'jpeg' ? 'image/jpeg' : `image/${match[1]}`
    const result = db.prepare('INSERT INTO return_photos(prop_id,user_id,visitor_key,image,mime,caption) VALUES (?,?,?,?,?,?)').run(propId, session?.user.id || null, visitorKey, image, mime, caption)
    res.status(201).json({ data: { id: Number(result.lastInsertRowid), status: 'pending', message: '返图已提交，审核通过后会公开展示' } })
  })

  app.post('/api/photos/:id/like', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    const photoId = Number(req.params.id)
    const visitorKey = clean(req.headers['x-visitor-id'], 100)
    if (visitorKey.length < 8) return fail(res, 422, '访客标识无效，请刷新页面')
    if (!db.prepare("SELECT id FROM return_photos WHERE id=? AND status='approved'").get(photoId)) return fail(res, 404, '返图不存在或尚未公开')
    const result = db.transaction(() => {
      const existing = db.prepare('SELECT id FROM photo_likes WHERE photo_id=? AND owner_key=?').get(photoId, current.key)
      if (existing) db.prepare('DELETE FROM photo_likes WHERE id=?').run(existing.id)
      else db.prepare('INSERT INTO photo_likes(photo_id,user_id,visitor_key,owner_key) VALUES (?,?,?,?)').run(photoId, session?.user.id || null, visitorKey, current.key)
      return { liked: !existing, likeCount: db.prepare('SELECT COUNT(*) AS count FROM photo_likes WHERE photo_id=?').get(photoId).count }
    })()
    res.json({ data: result })
  })

  app.get('/api/photos/:id/comments', (req, res) => {
    const photoId = Number(req.params.id)
    if (!db.prepare("SELECT id FROM return_photos WHERE id=? AND status='approved'").get(photoId)) return fail(res, 404, '返图不存在或尚未公开')
    const session = sessionFor(req)
    const current = owner(req, session)
    const rows = db.prepare('SELECT c.*,u.display_name FROM photo_comments c LEFT JOIN users u ON u.id=c.user_id WHERE c.photo_id=? ORDER BY c.id LIMIT 200').all(photoId)
    res.json({ data: rows.map(row => commentDto(row, current, session)) })
  })

  app.post('/api/photos/:id/comments', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    const photoId = Number(req.params.id)
    const visitorKey = clean(req.headers['x-visitor-id'], 100)
    const body = clean(req.body.body, 500)
    if (visitorKey.length < 8) return fail(res, 422, '访客标识无效，请刷新页面')
    if (!db.prepare("SELECT id FROM return_photos WHERE id=? AND status='approved'").get(photoId)) return fail(res, 404, '返图不存在或尚未公开')
    if (!body) return fail(res, 422, '评论内容不能为空')
    const result = db.prepare('INSERT INTO photo_comments(photo_id,user_id,visitor_key,owner_key,body) VALUES (?,?,?,?,?)').run(photoId, session?.user.id || null, visitorKey, current.key, body)
    const row = db.prepare('SELECT c.*,u.display_name FROM photo_comments c LEFT JOIN users u ON u.id=c.user_id WHERE c.id=?').get(result.lastInsertRowid)
    res.status(201).json({ data: commentDto(row, current, session) })
  })

  app.delete('/api/photos/comments/:id', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    const id = Number(req.params.id)
    const comment = db.prepare('SELECT * FROM photo_comments WHERE id=?').get(id)
    if (!comment) return fail(res, 404, '评论不存在')
    if (comment.owner_key !== current.key && session?.active_role !== 'admin') return fail(res, 403, '只能删除自己的评论')
    db.prepare('DELETE FROM photo_comments WHERE id=?').run(id)
    if (session?.active_role === 'admin') audit(session.user.id, '删除评论', 'photo_comment', id, `返图 ${comment.photo_id}`)
    const commentCount = db.prepare('SELECT COUNT(*) AS count FROM photo_comments WHERE photo_id=?').get(comment.photo_id).count
    res.json({ data: { id, photoId: comment.photo_id, deleted: true, commentCount } })
  })

  app.get('/api/admin/photos', requireAdmin, (req, res) => {
    const rows = db.prepare(`${photoJoin} ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END,p.id DESC LIMIT 200`).all()
    res.json({ data: rows.map(photoDto) })
  })

  app.patch('/api/admin/photos/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id)
    const status = req.body.status === 'rejected' ? 'rejected' : 'approved'
    const note = clean(req.body.reviewNote, 300)
    const current = db.prepare('SELECT * FROM return_photos WHERE id=?').get(id)
    if (!current) return fail(res, 404, '返图不存在')
    db.prepare('UPDATE return_photos SET status=?,reviewed_at=CURRENT_TIMESTAMP,reviewer_id=?,review_note=? WHERE id=?').run(status, req.session.user.id, note, id)
    const photo = db.prepare(`${photoJoin} WHERE p.id=?`).get(id)
    notify(db, {
      userId: photo.user_id,
      visitorKey: photo.visitor_key,
      type: status === 'approved' ? 'photo-approved' : 'photo-rejected',
      title: status === 'approved' ? '你的返图已通过审核' : '你的返图未通过审核',
      body: status === 'approved' ? `项目「${photo.title}」的返图已公开展示。` : `项目「${photo.title}」的返图未通过审核。${note ? `原因：${note}` : ''}`,
      operatorId: photo.operator_id,
    })
    audit(req.session.user.id, status === 'approved' ? '通过返图' : '驳回复图', 'photo', id, photo.title)
    res.json({ data: { id, status, message: status === 'approved' ? '返图已通过并公开' : '返图已驳回' } })
  })

  app.post('/api/tickets', (req, res) => {
    const session = sessionFor(req)
    const propId = Number(req.body.propId)
    const subject = clean(req.body.subject, 100)
    const message = clean(req.body.message, 1500)
    const visitorKey = clean(req.headers['x-visitor-id'], 100)
    if (visitorKey.length < 8) return fail(res, 422, '访客标识无效，请刷新页面')
    const prop = db.prepare('SELECT id,creator_id,title FROM props WHERE id=?').get(propId)
    if (!prop) return fail(res, 404, '开源项目不存在')
    if (subject.length < 2) return fail(res, 422, '请填写至少 2 个字符的工单标题')
    if (message.length < 5) return fail(res, 422, '请详细描述至少 5 个字符的问题或建议')
    const result = db.prepare('INSERT INTO tickets(prop_id,creator_id,user_id,visitor_key,subject,message) VALUES (?,?,?,?,?,?)').run(propId, prop.creator_id, session?.user.id || null, visitorKey, subject, message)
    const creator = db.prepare('SELECT user_id FROM creators WHERE id=?').get(prop.creator_id)
    if (creator?.user_id) notify(db, {
      userId: creator.user_id,
      visitorKey: `creator-${prop.creator_id}`,
      type: 'ticket-new',
      title: '你收到新的项目工单',
      body: `项目「${prop.title}」收到反馈：${subject}`,
      ticketId: Number(result.lastInsertRowid),
    })
    res.status(201).json({ data: { id: Number(result.lastInsertRowid), status: 'open', message: '工单已发送给创作者' } })
  })

  app.get('/api/tickets/mine', (req, res) => {
    const session = sessionFor(req)
    const current = owner(req, session)
    if (!current.value) return fail(res, 422, '访客标识无效，请刷新页面')
    const rows = db.prepare(`${ticketJoin} WHERE t.${current.field}=? ORDER BY t.updated_at DESC LIMIT 50`).all(current.value)
    res.json({ data: rows.map(row => ticketDto(db, row)) })
  })

  app.get('/api/studio/tickets', requireAuth, (req, res) => {
    const isAdmin = req.session.active_role === 'admin'
    const isCreator = req.session.active_role === 'creator'
    if (!isAdmin && !isCreator) return fail(res, 403, '当前身份没有工单权限')
    const rows = isAdmin ? db.prepare(`${ticketJoin} ORDER BY t.updated_at DESC LIMIT 200`).all() : db.prepare(`${ticketJoin} WHERE t.creator_id=? ORDER BY t.updated_at DESC LIMIT 200`).all(req.session.user.creator_id)
    res.json({ data: rows.map(row => ticketDto(db, row)) })
  })

  app.get('/api/studio/tickets/:id', requireAuth, (req, res) => {
    const ticket = db.prepare('SELECT * FROM tickets WHERE id=?').get(Number(req.params.id))
    if (!ticket) return fail(res, 404, '工单不存在')
    if (!ticketAccess(req.session, ticket)) return fail(res, 403, '只能查看自己收到的工单')
    const row = db.prepare(`${ticketJoin} WHERE t.id=?`).get(ticket.id)
    res.json({ data: ticketDto(db, row) })
  })

  function ticketAccess(session, ticket) {
    if (session.active_role === 'admin') return true
    return session.active_role === 'creator' && ticket.creator_id === session.user.creator_id
  }

  app.post('/api/studio/tickets/:id/replies', requireAuth, (req, res) => {
    const id = Number(req.params.id)
    const current = db.prepare('SELECT * FROM tickets WHERE id=?').get(id)
    if (!current) return fail(res, 404, '工单不存在')
    if (!ticketAccess(req.session, current)) return fail(res, 403, '只能回复自己收到的工单')
    const message = clean(req.body.message, 1500)
    if (message.length < 2) return fail(res, 422, '回复内容至少需要 2 个字符')
    db.prepare('INSERT INTO ticket_replies(ticket_id,author_user_id,author_role,message) VALUES (?,?,?,?)').run(id, req.session.user.id, req.session.active_role, message)
    db.prepare('UPDATE tickets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run('replied', id)
    const ticket = db.prepare(`${ticketJoin} WHERE t.id=?`).get(id)
    notify(db, {
      userId: current.user_id,
      visitorKey: current.visitor_key,
      type: 'ticket-reply',
      title: '你的工单有了新回复',
      body: `创作者 ${ticket.creator_name} 回复了「${ticket.subject}」：${message}`,
      operatorId: ticket.operator_id,
      ticketId: id,
    })
    audit(req.session.user.id, '回复工单', 'ticket', id, current.subject)
    res.json({ data: { id, status: 'replied', message: '回复已发送给提交人' } })
  })

  app.post('/api/studio/tickets/:id/close', requireAuth, (req, res) => {
    const id = Number(req.params.id)
    const current = db.prepare('SELECT * FROM tickets WHERE id=?').get(id)
    if (!current) return fail(res, 404, '工单不存在')
    if (!ticketAccess(req.session, current)) return fail(res, 403, '只能关闭自己收到的工单')
    db.prepare('UPDATE tickets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run('closed', id)
    audit(req.session.user.id, '关闭工单', 'ticket', id, current.subject)
    res.json({ data: { id, status: 'closed', message: '工单已关闭' } })
  })
}
