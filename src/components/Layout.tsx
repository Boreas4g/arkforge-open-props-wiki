import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ArrowUpRight, Bell, Boxes, Users, HeartHandshake, Images, LayoutDashboard, LogOut, LogIn, Shapes, Sparkles, MessagesSquare, Wrench, Search } from 'lucide-react'
import { toast } from 'sonner'
import Logo from './Logo'
import AuthDialog from './AuthDialog'
import OperatorDialog from './OperatorDialog'
import CreatorDialog from './CreatorDialog'
import Backdrop from './Backdrop'
import Toolbox from './Toolbox'
import { logoutRequest, useApp } from '@/context/AppContext'

const mainNav = [
  { to: '/', label: '干员图鉴', en: 'ARCHIVE', icon: Boxes, end: true },
  { to: '/derivatives', label: '衍生品', en: 'DERIVATIVES', icon: Shapes },
  { to: '/photos', label: '返图专区', en: 'COMMUNITY', icon: Images },
  { to: '/creators', label: '创作者', en: 'MAKERS', icon: Users },
  { to: '/wishes', label: '许愿清单', en: 'WISHES', icon: HeartHandshake },
]
const utilityNav = [
  { to: '/inbox', label: '工单中心', en: 'TICKETS', icon: MessagesSquare },
  { to: '/studio', label: '工作台', en: 'WORKSPACE', icon: LayoutDashboard },
]

export default function Layout() {
  const { data, user, setUser, setAuthOpen, unreadCount, refresh } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [toolboxOpen, setToolboxOpen] = useState(false)
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') || '')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (location.pathname === '/') setQuery(new URLSearchParams(location.search).get('q') || '')
  }, [location.pathname, location.search])

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '/') { event.preventDefault(); searchRef.current?.focus() }
      if (event.key.toLowerCase() === 't') { event.preventDefault(); setToolboxOpen(open => !open) }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const submitSearch = (value: string) => {
    const params = new URLSearchParams(location.pathname === '/' ? location.search : '')
    const next = value.trim()
    if (next) params.set('q', next)
    else params.delete('q')
    navigate({ pathname: '/', search: params.toString() }, { replace: location.pathname === '/' })
  }

  const logout = async () => {
    try {
      await logoutRequest()
      setUser(null)
      await refresh()
      toast.success('已安全退出')
      navigate('/')
    } catch (err) { toast.error(err instanceof Error ? err.message : '退出登录失败，请重试') }
  }

  return (
    <div className="app-shell">
      <Backdrop />
      <aside className="sidebar">
        <Logo />
        <div className="sidebar-caption">OPEN PROP DATABASE<br />RHODES ISLAND / CN</div>
        <nav className="side-nav" aria-label="主导航">
          {mainNav.map(({ to, label, en, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'active' : ''}>
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}<small>{en}</small></span>
            </NavLink>
          ))}
          <div className="side-nav-divider" />
          {utilityNav.map(({ to, label, en, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'active' : ''}>
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}<small>{en}</small></span>
              {to === '/inbox' && unreadCount > 0 && <i className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</i>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-meter">
          <span>已收录开源项目</span>
          <strong>{String(data?.stats.projects || 0).padStart(3, '0')}</strong>
          <div><i style={{ width: `${Math.min(100, (data?.stats.projects || 0) / 1.2)}%` }} /></div>
          <small>每一份图纸，都让下一次创作更容易。</small>
        </div>
        <div className="sidebar-foot">PROTOTYPE / V0.3<br />NOT AFFILIATED WITH HYPGRYPH</div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="mobile-logo"><Logo compact /></div>
          <label className="global-search">
            <Search size={16} />
            <input
              ref={searchRef}
              value={query}
              onChange={event => {
                setQuery(event.target.value)
                if (location.pathname === '/') submitSearch(event.target.value)
              }}
              onKeyDown={event => { if (event.key === 'Enter') submitSearch(query) }}
              placeholder="搜索干员、形态、创作者…"
              aria-label="全站搜索"
            />
            <kbd>/</kbd>
          </label>
          <div className="top-actions">
            <a className="oshi-link" href="/oshi/" target="_blank" rel="noreferrer" title="在新窗口打开我推的明日方舟干员"><Sparkles size={16} /><span>我推的干员</span><ArrowUpRight size={12} /></a>
            <button className={`toolbox-trigger ${toolboxOpen ? 'active' : ''}`} onClick={() => setToolboxOpen(open => !open)} aria-expanded={toolboxOpen} aria-controls="babel-toolbox">
              <Wrench size={16} /><span>工具箱</span><kbd>T</kbd>
            </button>
            <NavLink to="/inbox" className={({ isActive }) => `inbox-link ${isActive ? 'active' : ''}`} aria-label={`工单中心，${unreadCount} 条未读`}><Bell size={19} />{unreadCount > 0 && <span>{unreadCount > 99 ? '99+' : unreadCount}</span>}</NavLink>
            {user ? (
              <div className="user-chip">
                <button className="user-name" onClick={() => user.role === 'user' ? toast.info(`欢迎，${user.displayName}`) : navigate('/studio')}><span>{user.displayName}</span><small>{user.activeRole === 'admin' ? '管理员' : user.activeRole === 'creator' ? '创作者' : '博士'}</small></button>
                <button className="icon-button" onClick={logout} aria-label="退出登录"><LogOut size={17} /></button>
              </div>
            ) : <button className="login-button" onClick={() => setAuthOpen(true)}><LogIn size={16} /><span>登录 / 注册</span></button>}
          </div>
        </header>
        <main><Outlet /></main>
        <footer className="site-footer">
          <span>BABELHUB © 2026 · 巴别枢纽</span>
          <span>干员资料与图像来源 <a href="https://prts.wiki/" target="_blank" rel="noreferrer">PRTS.wiki</a> · 作品链接与许可证以 MakerWorld 原始页面为准</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {mainNav.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end}><Icon size={20} /><span>{label}</span></NavLink>)}
      </nav>
      <AuthDialog />
      <OperatorDialog />
      <CreatorDialog />
      <Toolbox open={toolboxOpen} onClose={() => setToolboxOpen(false)} />
    </div>
  )
}
