import { NavLink, Outlet, useNavigate } from 'react-router'
import { Boxes, Users, HeartHandshake, LayoutDashboard, ExternalLink, LogOut, LogIn, Shapes } from 'lucide-react'
import { toast } from 'sonner'
import Logo from './Logo'
import AuthDialog from './AuthDialog'
import OperatorDialog from './OperatorDialog'
import CreatorDialog from './CreatorDialog'
import { logoutRequest, useApp } from '@/context/AppContext'

const navItems = [
  { to: '/', label: '干员图鉴', en: 'ARCHIVE', icon: Boxes, end: true },
  { to: '/derivatives', label: '衍生品', en: 'DERIVATIVES', icon: Shapes },
  { to: '/creators', label: '创作者', en: 'MAKERS', icon: Users },
  { to: '/wishes', label: '许愿清单', en: 'WISHES', icon: HeartHandshake },
  { to: '/studio', label: '工作台', en: 'WORKSPACE', icon: LayoutDashboard },
]

export default function Layout() {
  const { data, user, setUser, setAuthOpen } = useApp()
  const navigate = useNavigate()
  const logout = async () => {
    await logoutRequest()
    setUser(null)
    toast.success('已安全退出')
    navigate('/')
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <div className="sidebar-caption">OPEN PROP DATABASE<br />RHODES ISLAND / CN</div>
        <nav className="side-nav" aria-label="主导航">
          {navItems.map(({ to, label, en, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'active' : ''}>
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}<small>{en}</small></span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-meter">
          <span>已收录开源项目</span>
          <strong>{String(data?.stats.projects || 0).padStart(3, '0')}</strong>
          <div><i style={{ width: `${Math.min(100, (data?.stats.projects || 0) / 1.2)}%` }} /></div>
          <small>每一份图纸，都让下一次创作更容易。</small>
        </div>
        <div className="sidebar-foot">PROTOTYPE / V0.1<br />NOT AFFILIATED WITH HYPGRYPH</div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="mobile-logo"><Logo compact /></div>
          <div className="system-status"><i /> BABELHUB SYSTEM <span>/</span> 数据已同步</div>
          <div className="top-actions">
            <a href="https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88" target="_blank" rel="noreferrer">PRTS 数据源 <ExternalLink size={13} /></a>
            {user ? (
              <div className="user-chip">
                <button className="user-name" onClick={() => user.role === 'user' ? toast.info(`欢迎，${user.displayName}`) : navigate('/studio')}>{user.displayName}<small>{user.activeRole === 'admin' ? '管理员' : user.activeRole === 'creator' ? '创作者' : '博士'}</small></button>
                <button className="icon-button" onClick={logout} aria-label="退出登录"><LogOut size={17} /></button>
              </div>
            ) : <button className="login-button" onClick={() => setAuthOpen(true)}><LogIn size={16} /> 登录 / 注册</button>}
          </div>
        </header>
        <main><Outlet /></main>
        <footer className="site-footer">
          <span>BABELHUB © 2026 · 巴别枢纽</span>
          <span>干员资料与图像来源 <a href="https://prts.wiki/" target="_blank" rel="noreferrer">PRTS.wiki</a> · 作品链接与许可证以 MakerWorld 原始页面为准</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="移动端导航">
        {navItems.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end}><Icon size={20} /><span>{label}</span></NavLink>)}
      </nav>
      <AuthDialog />
      <OperatorDialog />
      <CreatorDialog />
    </div>
  )
}
