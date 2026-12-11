import { useState } from 'react'
import { BadgeCheck, Briefcase, Send } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'

export type WishContactMode = 'claim' | 'commission'
interface Target {
  skinId: string
  operatorName: string
  skinName: string
  mode: WishContactMode
}

export default function WishContactDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const [mode, setMode] = useState<WishContactMode>(target.mode)
  const [contact, setContact] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submit = async () => {
    if (contact.trim().length < 2) { toast.error('请填写可联系到你的方式'); return }
    setSubmitting(true)
    try {
      await api('/wishes/' + encodeURIComponent(target.skinId) + '/claims', json('POST', { kind: mode, contact: contact.trim(), message: message.trim() }))
      toast.success(mode === 'claim' ? '认领信息已提交，我们会尽快联系你' : '接单意向已提交，我们会尽快联系你')
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '提交失败，请稍后重试')
    } finally { setSubmitting(false) }
  }
  return (
    <Modal open onClose={onClose} title={mode === 'claim' ? '作者认领' : '接单意向'} description={`${target.operatorName} · ${target.skinName}`} size="md">
      <div className="wish-contact-dialog">
        <div className="wish-contact-modes" role="tablist" aria-label="认领或接单">
          <button role="tab" aria-selected={mode === 'claim'} className={mode === 'claim' ? 'active' : ''} onClick={() => setMode('claim')}><BadgeCheck size={16} />我是作者，认领这个皮肤</button>
          <button role="tab" aria-selected={mode === 'commission'} className={mode === 'commission' ? 'active' : ''} onClick={() => setMode('commission')}><Briefcase size={16} />我想接单 / 定制</button>
        </div>
        <p className="wish-contact-note">{mode === 'claim' ? '如果你是这个皮肤的作者或能补齐图纸，留下联系方式，运营会与你对接认领与开源信息。' : '如果你可以接单或提供定制制作服务，留下联系方式与可承接范围，需求方会通过平台与你联系。'}</p>
        <label className="wish-contact-field"><span>联系方式 <em>QQ / 微信 / 邮箱</em></span><input value={contact} onChange={event => setContact(event.target.value)} placeholder="例如：QQ 123456789" /></label>
        <label className="wish-contact-field"><span>补充说明 <em>选填</em></span><textarea value={message} onChange={event => setMessage(event.target.value)} placeholder="可承接范围、参考工期、作品链接等" rows={3} /></label>
        <div className="wish-contact-actions">
          <button className="button secondary" onClick={onClose}>取消</button>
          <button className="button primary" onClick={() => void submit()} disabled={submitting}><Send size={15} />{submitting ? '提交中…' : '提交'}</button>
        </div>
      </div>
    </Modal>
  )
}
