import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'
import type { AdminAccount } from '@/types'

export default function AccountEditor({ open, onClose, account, onSaved }: { open: boolean; onClose: () => void; account: AdminAccount | null; onSaved: () => Promise<void> }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!account || !open) return
    setUsername(account.username || '')
    setEmail(account.email || '')
    setPhone(account.phone || '')
    setDisplayName(account.displayName)
    setPassword('')
    setError('')
  }, [account, open])
  if (!account) return null
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await api(`/admin/accounts/${account.id}/credentials`, json('PATCH', { username, email, phone, displayName, password }))
      await onSaved()
      toast.success('账号凭据已更新')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : '保存失败') }
    finally { setPending(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="修改账号凭据" description="仅主管理员可修改；密码留空则保持不变" size="sm">
      <form className="form-stack" onSubmit={submit}>
        <label>昵称<input value={displayName} onChange={e => setDisplayName(e.target.value)} minLength={2} required /></label>
        <label>登录用户名<input value={username} onChange={e => setUsername(e.target.value)} placeholder="4–32 位字母、数字或 _ . -" /></label>
        <label>登录邮箱<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>登录手机号<input value={phone} onChange={e => setPhone(e.target.value)} /></label>
        <label>新密码<input type="text" value={password} onChange={e => setPassword(e.target.value)} minLength={6} placeholder="留空则不修改密码" /><small className="field-hint">新密码只通过加密连接提交，不会显示在账号列表中。</small></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>取消</button><button className="button primary" disabled={pending}>{pending ? '正在保存…' : '保存凭据'}</button></div>
      </form>
    </Modal>
  )
}
