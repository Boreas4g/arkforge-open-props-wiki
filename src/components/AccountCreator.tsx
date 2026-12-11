import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'

export default function AccountCreator({ open, onClose, mode, onSaved }: { open: boolean; onClose: () => void; mode: 'admin' | 'creator'; onSaved: () => Promise<void> }) {
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await api(`/admin/${mode === 'admin' ? 'admins' : 'creators'}`, json('POST', { displayName, username, email, phone, password, creatorName: displayName }))
      await onSaved()
      toast.success(mode === 'admin' ? '子管理员已创建，可切换创作者身份' : '创作者账号已创建')
      setDisplayName(''); setUsername(''); setEmail(''); setPhone(''); setPassword('')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : '创建失败') }
    finally { setPending(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={mode === 'admin' ? '创建子管理员' : '创建创作者账号'} description={mode === 'admin' ? '子管理员拥有全部内容管理权限，并自动关联创作者身份' : '创作者只能维护自己的资料和发布的链接'} size="sm">
      <form className="form-stack" onSubmit={submit}>
        <label>{mode === 'admin' ? '管理员昵称' : '创作者名称'}<input value={displayName} onChange={e => setDisplayName(e.target.value)} minLength={2} required /></label>
        <label>登录用户名<input value={username} onChange={e => setUsername(e.target.value)} placeholder="与邮箱、手机号至少填写一项" /></label>
        <label>登录邮箱<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="与用户名、手机号至少填写一项" /></label>
        <label>登录手机号<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="与用户名、邮箱至少填写一项" /></label>
        <label>初始密码<input type="text" value={password} onChange={e => setPassword(e.target.value)} minLength={6} placeholder="至少 6 位" required /><small className="field-hint">请通过安全渠道交给新账号，并建议首次登录后更换。</small></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>取消</button><button className="button primary" disabled={pending}>{pending ? '正在创建…' : '确认创建'}</button></div>
      </form>
    </Modal>
  )
}
