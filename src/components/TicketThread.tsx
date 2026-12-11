import { ArrowUpRight, CircleCheck, MessagesSquare, Send } from 'lucide-react'
import type { ProjectTicket } from '@/types'
import { ticketStatusText } from '@/types'
import { formatTime } from '@/lib/format'

export default function TicketThread({ ticket, onOpenOperator, children }: {
  ticket: ProjectTicket
  onOpenOperator?: (id: string) => void
  children?: React.ReactNode
}) {
  return (
    <article className="ticket-thread">
      <div className="ticket-heading">
        <span className="ticket-number">#{String(ticket.id).padStart(4, '0')}</span>
        <div><h3>{ticket.subject}</h3><p>{ticket.operatorName} · {ticket.skinName} / {ticket.title}</p></div>
        <span className={`status-badge ${ticket.status}`}>{ticketStatusText[ticket.status]}</span>
      </div>
      <div className="ticket-message"><MessagesSquare size={17} /><div><span>提交人 · {formatTime(ticket.createdAt)}</span><p>{ticket.message}</p></div></div>
      {ticket.replies.map(reply => <div className="ticket-message reply" key={reply.id}><CircleCheck size={17} /><div><span>{reply.authorName} · {reply.authorRole === 'admin' ? '管理员' : '创作者'} · {formatTime(reply.createdAt)}</span><p>{reply.message}</p></div></div>)}
      {!ticket.replies.length && ticket.status !== 'closed' && <p className="ticket-waiting">创作者会在这里回复，回复后你也会收到站内信。</p>}
      <div className="ticket-footer"><span>创作者：{ticket.creatorName}</span>{onOpenOperator && <button className="text-button" onClick={() => onOpenOperator(ticket.operatorId)}>查看对应项目<ArrowUpRight size={14} /></button>}{children}</div>
    </article>
  )
}

export function ReplyForm({ value, onChange, onSubmit, pending }: { value: string; onChange: (value: string) => void; onSubmit: () => void; pending: boolean }) {
  return (
    <form className="ticket-reply-form" onSubmit={event => { event.preventDefault(); onSubmit() }}>
      <label htmlFor="ticket-reply">回复提交人<textarea id="ticket-reply" value={value} onChange={event => onChange(event.target.value)} minLength={2} maxLength={1500} placeholder="说明问题原因、修改方案或更新版本…" required /></label>
      <button className="button primary" disabled={pending || value.trim().length < 2}>{pending ? '正在发送…' : '发送回复'}<Send size={15} /></button>
    </form>
  )
}
