import { useEffect, useState, type FormEvent } from 'react'
import { MessagesSquare, Send } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'
import type { PropItem } from '@/types'

export default function FeedbackDialog({ prop, operatorName, skinName, onClose, onSent }: {
  prop: PropItem | null
  operatorName: string
  skinName: string
  onClose: () => void
  onSent?: () => void
}) {
  const [subject, setSubject] = useState('模型问题反馈')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  useEffect(() => { if (prop) { setSubject('模型问题反馈'); setMessage('') } }, [prop])
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!prop) return
    setPending(true)
    try {
      await api('/tickets', json('POST', { propId: prop.id, subject, message }))
      toast.success('工单已发送，创作者回复后会在站内信通知你')
      onSent?.()
      onClose()
    } catch (err) { toast.error(err instanceof Error ? err.message : '工单提交失败') }
    finally { setPending(false) }
  }
  return (
    <Modal open={Boolean(prop)} onClose={onClose} title="向创作者反馈" description={`${operatorName} · ${skinName} / ${prop?.title || ''}`} size="sm">
      <form className="form-stack" onSubmit={submit}>
        <div className="feedback-recipient"><MessagesSquare size={21} /><span>工单将发送给<strong>{prop?.creatorName}</strong><small>可反馈文件缺失、装配问题、打印建议或版本疑问。</small></span></div>
        <label>反馈标题<input value={subject} onChange={event => setSubject(event.target.value)} minLength={2} maxLength={100} placeholder="例如：剑柄连接件尺寸问题" required /></label>
        <label>问题描述<textarea value={message} onChange={event => setMessage(event.target.value)} minLength={5} maxLength={1500} rows={6} placeholder="请描述使用的文件版本、出现问题的部件和具体情况…" required /><span className="field-hint">{message.length} / 1500 字</span></label>
        <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>取消</button><button className="button primary" disabled={pending}>{pending ? '正在发送…' : '发送工单'}<Send size={15} /></button></div>
      </form>
    </Modal>
  )
}
