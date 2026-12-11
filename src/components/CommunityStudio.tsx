import { useCallback, useEffect, useState } from 'react'
import { Check, MessageSquareText, SearchCheck, X } from 'lucide-react'
import { toast } from 'sonner'
import { api, json } from '@/lib/api'
import type { CommunityPhoto, ProjectTicket } from '@/types'
import { photoStatusText } from '@/types'
import { formatTime } from '@/lib/format'
import { useApp } from '@/context/AppContext'
import TicketThread, { ReplyForm } from './TicketThread'

export default function CommunityStudio({ mode, adminMode }: { mode: 'photos' | 'tickets'; adminMode: boolean }) {
  const { refreshInbox, openOperator } = useApp()
  const [photos, setPhotos] = useState<CommunityPhoto[]>([])
  const [tickets, setTickets] = useState<ProjectTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'active' | 'all'>('active')
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [replies, setReplies] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      if (mode === 'photos') setPhotos(await api<CommunityPhoto[]>('/admin/photos'))
      else setTickets(await api<ProjectTicket[]>('/studio/tickets'))
    } catch (err) { toast.error(err instanceof Error ? err.message : '工作区数据加载失败') }
    finally { setLoading(false) }
  }, [mode])
  useEffect(() => { void load() }, [load])

  const review = async (photo: CommunityPhoto, status: 'approved' | 'rejected') => {
    const reviewNote = notes[photo.id]?.trim() || ''
    if (status === 'rejected' && !reviewNote) return toast.error('驳回归档前请填写原因')
    setBusy(photo.id)
    try {
      await api(`/admin/photos/${photo.id}`, json('PATCH', { status, reviewNote }))
      toast.success(status === 'approved' ? '返图已通过并公开展示' : '返图已驳回，上传者会收到站内信')
      await Promise.all([load(), refreshInbox()])
    } catch (err) { toast.error(err instanceof Error ? err.message : '审核操作失败') }
    finally { setBusy(null) }
  }
  const reply = async (ticket: ProjectTicket) => {
    const message = replies[ticket.id]?.trim() || ''
    if (message.length < 2) return
    setBusy(ticket.id)
    try {
      await api(`/studio/tickets/${ticket.id}/replies`, json('POST', { message }))
      setReplies(values => ({ ...values, [ticket.id]: '' }))
      toast.success('回复已发送给提交人')
      await Promise.all([load(), refreshInbox()])
    } catch (err) { toast.error(err instanceof Error ? err.message : '回复失败') }
    finally { setBusy(null) }
  }
  const close = async (ticket: ProjectTicket) => {
    setBusy(ticket.id)
    try {
      await api(`/studio/tickets/${ticket.id}/close`, json('POST', {}))
      toast.success('工单已关闭')
      await load()
    } catch (err) { toast.error(err instanceof Error ? err.message : '关闭工单失败') }
    finally { setBusy(null) }
  }

  const activePhotos = photos.filter(photo => photo.status === 'pending')
  const activeTickets = tickets.filter(ticket => ticket.status !== 'closed')
  const shownPhotos = filter === 'active' ? activePhotos : photos
  const shownTickets = filter === 'active' ? activeTickets : tickets
  return (
    <section className="community-studio">
      <div className="studio-toolbar"><div><h2>{mode === 'photos' ? '返图审核' : adminMode ? '全部项目工单' : '创作者工单'}</h2><p>{mode === 'photos' ? '审核通过后，图片才会出现在返图专区。' : '回复会同时出现在提交人的工单与站内信中。'}</p></div><div className="view-tabs"><button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>{mode === 'photos' ? '待审核' : '待处理'}<span>{mode === 'photos' ? activePhotos.length : activeTickets.length}</span></button><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>全部记录</button></div></div>
      {loading ? <div className="table-empty">正在读取{mode === 'photos' ? '待审核返图' : '工单'}…</div> : mode === 'photos' ? (
        shownPhotos.length ? <div className="review-grid">{shownPhotos.map(photo => <article className="review-card" key={photo.id}><div className="review-photo"><img src={photo.image} alt={`${photo.title}待审核返图`} /><span className={`status-badge ${photo.status}`}>{photoStatusText[photo.status]}</span></div><div className="review-copy"><span>{photo.operatorName} · {photo.skinName}</span><h3>{photo.title}</h3><p>{photo.caption || '未填写返图说明'}</p><time>{formatTime(photo.createdAt)}</time><small className="review-uploader">上传人：{photo.uploaderId}</small>{photo.status === 'pending' ? <><label>审核说明<textarea value={notes[photo.id] || ''} onChange={event => setNotes(values => ({ ...values, [photo.id]: event.target.value }))} placeholder="通过可不填；驳回时请说明原因" maxLength={300} /></label><div className="review-actions"><button className="button secondary" disabled={busy === photo.id} onClick={() => void review(photo, 'rejected')}><X size={15} />驳回</button><button className="button primary" disabled={busy === photo.id} onClick={() => void review(photo, 'approved')}><Check size={15} />通过并公开</button></div></> : photo.reviewNote && <p className="review-reason">审核说明：{photo.reviewNote}</p>}</div></article>)}</div> : <div className="workspace-empty"><SearchCheck size={35} /><h3>{filter === 'active' ? '没有待审核的返图' : '还没有返图记录'}</h3><p>用户提交返图后，会出现在这里等待审核。</p></div>
      ) : shownTickets.length ? <div className="ticket-list studio-tickets">{shownTickets.map(ticket => <TicketThread key={ticket.id} ticket={ticket} onOpenOperator={openOperator}>{ticket.status !== 'closed' && <div className="ticket-handling"><ReplyForm value={replies[ticket.id] || ''} onChange={value => setReplies(values => ({ ...values, [ticket.id]: value }))} onSubmit={() => void reply(ticket)} pending={busy === ticket.id} /><button className="text-button" disabled={busy === ticket.id} onClick={() => void close(ticket)}>关闭工单</button></div>}</TicketThread>)}</div> : <div className="workspace-empty"><MessageSquareText size={35} /><h3>{filter === 'active' ? '当前没有待处理工单' : '还没有收到项目反馈'}</h3><p>用户在开源项目中点击“反馈”后，工单会发送到这里。</p></div>}
    </section>
  )
}
