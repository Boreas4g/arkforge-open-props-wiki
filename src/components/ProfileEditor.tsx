import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'
import type { Creator } from '@/types'

export default function ProfileEditor({ open, onClose, creator, adminMode, onSaved }: { open: boolean; onClose: () => void; creator: Creator | null; adminMode: boolean; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ name: '', bio: '', avatar: '', xhsUrl: '', douyinUrl: '', bilibiliUrl: '', makerworldUrl: '', wechatId: '', wechatQr: '', qq: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (creator && open) {
      setForm({ name: creator.name, bio: creator.bio, avatar: creator.avatar, xhsUrl: creator.xhsUrl, douyinUrl: creator.douyinUrl, bilibiliUrl: creator.bilibiliUrl, makerworldUrl: creator.makerworldUrl, wechatId: creator.wechatId, wechatQr: creator.wechatQr, qq: creator.qq })
      setError('')
    }
  }, [creator, open])
  if (!creator) return null
  const set = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }))
  const upload = (key: 'avatar' | 'wechatQr') => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 1_500_000) { setError('图片不能超过 1.5 MB，请压缩后再上传'); return }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('请上传 PNG、JPG 或 WebP 图片'); return }
    const reader = new FileReader()
    reader.onload = () => set(key, String(reader.result))
    reader.readAsDataURL(file)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await api(adminMode ? `/admin/creators/${creator.id}` : '/creator/profile', json('PATCH', form))
      await onSaved()
      toast.success('创作者主页已更新')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : '保存失败') }
    finally { setPending(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="编辑创作者主页" description="这些信息会显示在前台创作者弹窗中" size="lg">
      <form className="profile-editor" onSubmit={submit}>
        <div className="profile-image-fields">
          <label className="image-uploader"><img src={form.avatar} alt="创作者头像预览" /><span><Upload size={15} /> 上传头像</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload('avatar')} /></label>
          <label className="image-uploader qr-uploader">{form.wechatQr ? <img src={form.wechatQr} alt="微信二维码预览" /> : <div className="qr-placeholder">未上传二维码<small>填写微信号时可自动生成</small></div>}<span><Upload size={15} /> 上传微信二维码</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload('wechatQr')} /></label>
        </div>
        <div className="form-stack">
          <div className="form-grid-2"><label>创作者名称<input value={form.name} onChange={e => set('name', e.target.value)} minLength={2} required /></label><label>QQ 号<input value={form.qq} onChange={e => set('qq', e.target.value)} placeholder="用于前台复制联系" /></label></div>
          <label>个人介绍<textarea value={form.bio} onChange={e => set('bio', e.target.value)} rows={3} placeholder="擅长方向、制作理念与开源约定…" /></label>
          <div className="form-grid-2"><label>小红书链接<input type="url" value={form.xhsUrl} onChange={e => set('xhsUrl', e.target.value)} placeholder="https://www.xiaohongshu.com/…" /></label><label>抖音链接<input type="url" value={form.douyinUrl} onChange={e => set('douyinUrl', e.target.value)} placeholder="https://www.douyin.com/…" /></label></div>
          <div className="form-grid-2"><label>B 站链接<input type="url" value={form.bilibiliUrl} onChange={e => set('bilibiliUrl', e.target.value)} placeholder="https://space.bilibili.com/…" /></label><label>MakerWorld 链接<input type="url" value={form.makerworldUrl} onChange={e => set('makerworldUrl', e.target.value)} placeholder="https://makerworld.com.cn/…" /></label></div>
          <label>微信号<input value={form.wechatId} onChange={e => set('wechatId', e.target.value)} placeholder="填写后可生成联系二维码；留空则显示未公开" /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>取消</button><button className="button primary" disabled={pending}>{pending ? '正在保存…' : '保存并公开'}</button></div>
        </div>
      </form>
    </Modal>
  )
}
