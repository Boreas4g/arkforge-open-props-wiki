import { useEffect, useState, type FormEvent } from 'react'
import { Mail, Smartphone, ArrowRight, ShieldCheck, Hammer } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { loginRequest, useApp } from '@/context/AppContext'
import { api, json } from '@/lib/api'
import type { User } from '@/types'

export default function AuthDialog() {
  const { authOpen, setAuthOpen, setUser } = useApp()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [method, setMethod] = useState<'password' | 'code'>('password')
  const [identifier, setIdentifier] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (!seconds) return
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [seconds])

  const sendCode = async () => {
    setError('')
    try {
      const result = await api<{ devCode?: string }>('/auth/code', json('POST', { identifier, purpose: mode }))
      if (result.devCode) {
        setDevCode(result.devCode)
        setCode(result.devCode)
      }
      setSeconds(60)
      toast.success('验证码已生成，有效期 5 分钟')
    } catch (err) { setError(err instanceof Error ? err.message : '验证码发送失败') }
  }

  const finish = (user: User) => {
    setUser(user)
    setAuthOpen(false)
    setError('')
    toast.success(`欢迎回来，${user.displayName}`)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const user = mode === 'login'
        ? await loginRequest({ identifier, password, code, mode: method })
        : await api<User>('/auth/register', json('POST', { identifier, displayName, password, code }))
      finish(user)
    } catch (err) { setError(err instanceof Error ? err.message : '操作失败') }
    finally { setPending(false) }
  }

  const demo = async (role: 'admin' | 'creator') => {
    setPending(true)
    setError('')
    try {
      finish(await loginRequest({ identifier: role === 'admin' ? 'admin@arkforge.cn' : 'maker@arkforge.cn', password: 'Arkforge2026!', mode: 'password' }))
    } catch (err) { setError(err instanceof Error ? err.message : '演示账号登录失败') }
    finally { setPending(false) }
  }

  return (
    <Modal open={authOpen} onClose={() => setAuthOpen(false)} title={mode === 'login' ? '接入博士终端' : '建立你的档案'} description="手机号与邮箱均可作为登录凭证" size="sm">
      <div className="auth-tabs">
        <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>账号登录</button>
        <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }}>新账号注册</button>
      </div>
      <form className="form-stack" onSubmit={submit}>
        <label>用户名 / 手机号 / 邮箱<div className="input-with-icon">{identifier.includes('@') ? <Mail size={17} /> : <Smartphone size={17} />}<input value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="用户名、13800138000 或 name@example.com" autoComplete="username" required /></div></label>
        {mode === 'register' && <label>你的昵称<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="至少 2 个字符" minLength={2} required /></label>}
        {mode === 'login' && <div className="method-switch"><button type="button" className={method === 'password' ? 'active' : ''} onClick={() => setMethod('password')}>密码登录</button><button type="button" className={method === 'code' ? 'active' : ''} onClick={() => setMethod('code')}>验证码登录</button></div>}
        {(mode === 'register' || method === 'password') && <label>密码<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'register' ? '至少 8 位，包含字母与数字' : '输入账号密码'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required /></label>}
        {(mode === 'register' || method === 'code') && <label>验证码<div className="code-row"><input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="6 位验证码" required /><button type="button" className="button secondary" onClick={sendCode} disabled={seconds > 0}>{seconds ? `${seconds}s` : '获取验证码'}</button></div></label>}
        {devCode && <div className="dev-code">本地开发验证码 <strong>{devCode}</strong><span>真实短信／邮件服务商尚未配置</span></div>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button primary wide" disabled={pending}>{pending ? '正在验证…' : mode === 'login' ? '进入 BabelHub' : '注册并登录'}<ArrowRight size={17} /></button>
      </form>
      {import.meta.env.DEV && <>
        <div className="demo-divider"><span>或使用演示身份</span></div>
        <div className="demo-actions">
          <button onClick={() => demo('admin')} disabled={pending}><ShieldCheck size={18} /><span>管理员演示<small>完整后台权限</small></span></button>
          <button onClick={() => demo('creator')} disabled={pending}><Hammer size={18} /><span>创作者演示<small>上传链接与资料</small></span></button>
        </div>
      </>}
    </Modal>
  )
}
