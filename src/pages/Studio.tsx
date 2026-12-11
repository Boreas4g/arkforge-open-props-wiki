import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Search, ShieldCheck, Hammer, LayoutDashboard, Box, Users, Shield, UserRound, ExternalLink, Activity, FileClock, ArrowUpRight, LockKeyhole, Images, MessageSquareText } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { api, json } from '@/lib/api'
import type { AdminAccount, AuditLog, Creator, StudioProp } from '@/types'
import PropEditor from '@/components/PropEditor'
import ProfileEditor from '@/components/ProfileEditor'
import AccountCreator from '@/components/AccountCreator'
import AccountEditor from '@/components/AccountEditor'
import CommunityStudio from '@/components/CommunityStudio'

type Tab = 'overview' | 'props' | 'photos' | 'tickets' | 'creators' | 'admins' | 'profile'

export default function Studio() {
  const { data, user, setUser, setAuthOpen, refresh, openCreator } = useApp()
  const [tab, setTab] = useState<Tab>('overview')
  const [props, setProps] = useState<StudioProp[]>([])
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingProp, setEditingProp] = useState<StudioProp | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [editingCreator, setEditingCreator] = useState<Creator | null>(null)
  const [accountMode, setAccountMode] = useState<'admin' | 'creator' | null>(null)
  const [accounts, setAccounts] = useState<AdminAccount[]>([])
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(null)
  const adminMode = user?.role === 'admin' && user.activeRole === 'admin'

  const loadOverview = useCallback(async () => {
    if (!user || user.role === 'user') return
    setLoading(true)
    try {
      const result = await api<{ props: StudioProp[]; logs: AuditLog[] }>('/studio/overview')
      setProps(result.props)
      setLogs(result.logs)
    } catch (err) { toast.error(err instanceof Error ? err.message : '工作台数据加载失败') }
    finally { setLoading(false) }
  }, [user?.id, user?.activeRole])
  useEffect(() => { loadOverview() }, [loadOverview])
  const refreshAll = useCallback(async () => { await Promise.all([refresh(), loadOverview()]) }, [refresh, loadOverview])
  const loadAccounts = useCallback(async () => {
    if (!user?.isSuper) return
    try { setAccounts(await api<AdminAccount[]>('/admin/accounts')) }
    catch (err) { toast.error(err instanceof Error ? err.message : '账号列表加载失败') }
  }, [user?.id, user?.isSuper])
  useEffect(() => { if (tab === 'admins') loadAccounts() }, [tab, loadAccounts])

  const switchRole = async (role: 'admin' | 'creator') => {
    try {
      const next = await api<typeof user>('/auth/switch', json('POST', { role }))
      setUser(next)
      setTab('overview')
      toast.success(role === 'admin' ? '已切换到管理员身份' : '已切换到创作者身份')
    } catch (err) { toast.error(err instanceof Error ? err.message : '身份切换失败') }
  }

  const remove = async (prop: StudioProp) => {
    if (!window.confirm(`确定删除“${prop.title}”吗？此操作会立即同步到前台。`)) return
    try {
      await api(`${adminMode ? '/admin' : '/creator'}/props/${prop.id}`, { method: 'DELETE' })
      await refreshAll()
      toast.success('道具已删除')
    } catch (err) { toast.error(err instanceof Error ? err.message : '删除失败') }
  }

  const filteredProps = useMemo(() => props.filter(prop => !search || `${prop.title}${prop.operatorName}${prop.creatorName}`.toLowerCase().includes(search.toLowerCase())), [props, search])
  if (!user) return <div className="studio-gate"><LockKeyhole size={40} /><div className="section-code">WORKSPACE / RESTRICTED</div><h1>工作台需要身份验证</h1><p>使用管理员或创作者账号登录，管理开源道具与个人档案。</p><button className="button primary" onClick={() => setAuthOpen(true)}>登录工作台<ArrowUpRight size={17} /></button></div>
  if (user.role === 'user') return <div className="studio-gate"><LockKeyhole size={40} /><div className="section-code">ACCESS LEVEL / DOCTOR</div><h1>当前是普通博士账号</h1><p>普通账号可以浏览与许愿。创作者账号需由管理员在后台创建。</p></div>

  const currentCreator = data?.creators.find(creator => creator.id === user.creatorId) || null
  const tabs = [
    { id: 'overview' as Tab, label: '概览', icon: LayoutDashboard },
    { id: 'props' as Tab, label: adminMode ? '道具管理' : '我的道具', icon: Box },
    ...(adminMode ? [{ id: 'photos' as Tab, label: '返图审核', icon: Images }] : []),
    { id: 'tickets' as Tab, label: '项目工单', icon: MessageSquareText },
    ...(adminMode ? [{ id: 'creators' as Tab, label: '创作者', icon: Users }, { id: 'admins' as Tab, label: '管理员', icon: Shield }] : []),
    { id: 'profile' as Tab, label: '我的主页', icon: UserRound },
  ]
  const editProp = (prop: StudioProp) => { setEditingProp(prop); setEditorOpen(true) }
  const editCreator = (creator: Creator) => { setEditingCreator(creator); setProfileOpen(true) }

  return (
    <div className="studio-page page-pad">
      <section className="studio-heading">
        <div><div className="section-code">CONTROL DESK / {adminMode ? 'ADMINISTRATOR' : 'CREATOR'}</div><h1>{adminMode ? '开源档案控制台' : `${currentCreator?.name || user.displayName}的工作台`}</h1><p>{adminMode ? '管理道具、创作者与子管理员。所有修改会实时同步到前台档案。' : '发布你的开源图纸，维护创作者主页与联系方式。'}</p></div>
        {user.role === 'admin' && <div className="role-switch"><span>当前身份</span><button className={adminMode ? 'active' : ''} onClick={() => switchRole('admin')}><ShieldCheck size={16} /> 管理员</button><button className={!adminMode ? 'active' : ''} onClick={() => switchRole('creator')}><Hammer size={16} /> 创作者</button></div>}
      </section>
      <div className="studio-layout">
        <nav className="studio-tabs" aria-label="工作台栏目">{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><Icon size={17} />{label}</button>)}</nav>
        <div className="studio-content">
          {tab === 'overview' && <>
            <div className="studio-quick">
              <button onClick={() => { setEditingProp(null); setEditorOpen(true) }}><Plus size={18} /><b>发布新道具</b><span>新增一条开源图纸链接</span></button>
              <button onClick={() => setTab('props')}><Box size={18} /><b>道具管理</b><span>{adminMode ? '管理全部道具与来源' : '编辑我的图纸与说明'}</span></button>
              {adminMode
                ? <button onClick={() => setTab('photos')}><Images size={18} /><b>返图审核</b><span>处理待审核的实物返图</span></button>
                : <button onClick={() => currentCreator && editCreator(currentCreator)}><UserRound size={18} /><b>编辑主页</b><span>维护头像、简介与联系方式</span></button>}
              <button onClick={() => setTab('tickets')}><MessageSquareText size={18} /><b>项目工单</b><span>查看并回复用户反馈</span></button>
            </div>
            <div className="studio-metrics">
              <div><span>{adminMode ? '全部开源项目' : '我的开源项目'}</span><strong>{props.length}</strong><small>已发布链接</small></div>
              <div><span>{adminMode ? '入驻创作者' : '关联干员'}</span><strong>{adminMode ? data?.stats.creators || 0 : new Set(props.map(prop => prop.operatorName)).size}</strong><small>{adminMode ? '拥有独立创作者档案' : '已覆盖干员'}</small></div>
              <div><span>{adminMode ? '干员条目' : '个人主页状态'}</span><strong>{adminMode ? data?.stats.operators || 0 : currentCreator ? '正常' : '待建'}</strong><small>{adminMode ? `${data?.stats.skins || 0} 个皮肤形态` : '前台已可访问'}</small></div>
              <div><span>{adminMode ? '许愿信号' : '账号权限'}</span><strong>{adminMode ? data?.stats.wishes || 0 : '创作者'}</strong><small>{adminMode ? '等待开源的真实需求' : '链接与资料管理'}</small></div>
            </div>
            <div className="overview-columns">
              <section><div className="panel-heading"><div><span>RECENT UPLOADS</span><h2>最近更新</h2></div><button className="text-button" onClick={() => setTab('props')}>全部项目<ArrowUpRight size={14} /></button></div><div className="recent-list">{props.slice(0, 6).map(prop => <button key={prop.id} onClick={() => editProp(prop)}><img src={prop.operatorAvatar} alt="" /><span><strong>{prop.title}</strong><small>{prop.operatorName} · {prop.skinName} / {prop.creatorName}</small></span><time>{prop.updatedAt.slice(0, 10)}</time></button>)}</div></section>
              <section><div className="panel-heading"><div><span>{adminMode ? 'AUDIT TRAIL' : 'MAKER GUIDE'}</span><h2>{adminMode ? '操作日志' : '发布提示'}</h2></div>{adminMode ? <Activity size={18} /> : <FileClock size={18} />}</div>{adminMode ? <div className="audit-list">{logs.length ? logs.slice(0, 7).map(log => <div key={log.id}><i /><span><strong>{log.displayName || '系统'} {log.action}</strong><small>{log.detail}</small></span><time>{log.createdAt.slice(5, 16)}</time></div>) : <p className="muted-copy">完成一次新增或编辑后，操作日志会显示在这里。</p>}</div> : <ol className="maker-guide"><li>选择准确的干员与皮肤形态，避免错配图纸。</li><li>填写有效的 MakerWorld 或百度网盘 HTTPS 链接。</li><li>在说明中标注打印建议、授权方式与版本差异。</li><li>保持个人主页联系方式有效，方便使用者反馈。</li></ol>}</section>
            </div>
          </>}

          {tab === 'props' && <>
            <div className="studio-toolbar"><div className="filter-search"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索道具、干员或创作者" aria-label="搜索后台道具" /></div><button className="button primary" onClick={() => { setEditingProp(null); setEditorOpen(true) }}><Plus size={17} /> 发布道具</button></div>
            <div className={`data-table prop-admin-table ${adminMode ? 'admin' : 'creator'}`}><div className="data-table-head"><span>道具项目</span><span>干员 / 形态</span>{adminMode && <span>创作者</span>}<span>来源</span><span>更新日期</span><span>操作</span></div>{loading ? <div className="table-empty">正在读取工作台数据…</div> : filteredProps.map(prop => <div className="data-row" key={prop.id}><div className="table-project"><span className={`source-icon ${prop.type}`}>{prop.type === 'makerworld' ? 'MW' : 'BD'}</span><span><strong>{prop.title}</strong><small>{prop.category === 'weapon' ? '武器' : '配饰'} · {prop.description || '暂无项目说明'}</small></span></div><div className="table-operator"><img src={prop.operatorAvatar} alt="" /><span>{prop.operatorName}<small>{prop.skinName}</small></span></div>{adminMode && <span>{prop.creatorName}</span>}<a href={prop.url} target="_blank" rel="noreferrer">{prop.type === 'makerworld' ? 'MakerWorld' : '百度网盘'}<ExternalLink size={12} /></a><time>{prop.updatedAt.slice(0, 10)}</time><div className="row-actions"><button onClick={() => editProp(prop)} aria-label={`编辑${prop.title}`}><Pencil size={15} /></button><button className="danger" onClick={() => remove(prop)} aria-label={`删除${prop.title}`}><Trash2 size={15} /></button></div></div>)}</div>
            {!loading && !filteredProps.length && <div className="table-empty">暂无匹配项目，点击“发布道具”创建第一条链接。</div>}
          </>}

          {tab === 'photos' && adminMode && <CommunityStudio mode="photos" adminMode={adminMode} />}
          {tab === 'tickets' && <CommunityStudio mode="tickets" adminMode={adminMode} />}

          {tab === 'creators' && adminMode && <>
            <div className="studio-toolbar"><div><h2>创作者档案</h2><p>创建账号或编辑任意创作者的公开资料。</p></div><button className="button primary" onClick={() => setAccountMode('creator')}><Plus size={17} /> 创建创作者</button></div>
            <div className="admin-creator-list">{data?.creators.map(creator => <div key={creator.id}><img src={creator.avatar} alt="" /><button className="creator-admin-name" onClick={() => openCreator(creator.id)}><strong>{creator.name}</strong><small>{creator.username || creator.email || creator.phone || '未绑定登录方式'}</small></button><span className={`role-badge ${creator.role}`}>{creator.role === 'admin' ? '管理员兼任' : '创作者'}</span><button className="button secondary small" onClick={() => editCreator(creator)}><Pencil size={14} /> 编辑资料</button></div>)}</div>
          </>}

          {tab === 'admins' && adminMode && <>
            <div className="studio-toolbar"><div><h2>管理员账号</h2><p>管理员拥有相同的内容权限；仅主管理员可以修改登录凭据。</p></div><button className="button primary" onClick={() => setAccountMode('admin')}><Plus size={17} /> 创建子管理员</button></div>
            <div className="admin-list">{accounts.map(account => <div key={account.id}><ShieldCheck size={21} /><span><strong>{account.displayName}</strong><small>{account.username || account.email || account.phone}</small></span><span className="role-badge admin">{account.isSuper ? '主管理员' : account.role === 'admin' ? '管理员' : '创作者'}</span>{user.isSuper ? <button className="button secondary small" onClick={() => setEditingAccount(account)}><Pencil size={14} /> 修改凭据</button> : <span>全部内容权限</span>}</div>)}</div>
          </>}

          {tab === 'profile' && <div className="profile-panel"><img src={currentCreator?.avatar} alt="" /><div><div className="section-code">PUBLIC MAKER PROFILE</div><h2>{currentCreator?.name}</h2><p>{currentCreator?.bio}</p><span>前台显示头像、社交链接、微信二维码与 QQ 号。</span></div><div className="profile-panel-actions"><button className="button secondary" onClick={() => currentCreator && openCreator(currentCreator.id)}>预览主页<ArrowUpRight size={15} /></button><button className="button primary" onClick={() => currentCreator && editCreator(currentCreator)}><Pencil size={15} /> 编辑主页</button></div></div>}
        </div>
      </div>
      <PropEditor open={editorOpen} onClose={() => setEditorOpen(false)} prop={editingProp} adminMode={adminMode} onSaved={refreshAll} />
      <ProfileEditor open={profileOpen} onClose={() => setProfileOpen(false)} creator={editingCreator} adminMode={adminMode} onSaved={refreshAll} />
      <AccountCreator open={Boolean(accountMode)} onClose={() => setAccountMode(null)} mode={accountMode || 'creator'} onSaved={async () => { await Promise.all([refreshAll(), loadAccounts()]) }} />
      <AccountEditor open={Boolean(editingAccount)} onClose={() => setEditingAccount(null)} account={editingAccount} onSaved={async () => { await Promise.all([refreshAll(), loadAccounts()]) }} />
    </div>
  )
}