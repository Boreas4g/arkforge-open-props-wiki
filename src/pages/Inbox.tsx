import { useCallback, useEffect, useState } from 'react'
import { Bell, BellRing, CheckCheck, HeartHandshake, Image, MessagesSquare, PackageOpen } from 'lucide-react'
import { toast } from 'sonner'
import { api, json } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import type { AppNotification, ProjectTicket } from '@/types'
import { formatTime } from '@/lib/format'
import TicketThread, { ReplyForm } from '@/components/TicketThread'
import Modal from '@/components/Modal'

const icons: Record<string, typeof Bell> = { 'wish-open': PackageOpen, 'ticket-new': MessagesSquare, 'ticket-reply': MessagesSquare, 'photo-approved': Image, 'photo-rejected': Image }

export default function Inbox() {
  const { user, openOperator, unreadCount, refreshInbox, refresh } = useApp()
  const [tab, setTab] = useState<'notifications' | 'tickets'>('notifications')
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [tickets, setTickets] = useState<ProjectTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTicket, setActiveTicket] = useState<ProjectTicket | null>(null)
  const [reply, setReply] = useState('')
  const [replying, setReplying] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const [inbox, mine] = await Promise.all([
        api<{ items: AppNotification[]; unreadCount: number }>('/notifications'),
        api<ProjectTicket[]>('/tickets/mine'),
      ])
      setNotifications(inbox.items)
      setTickets(mine)
      await refreshInbox()
    } catch (err) { setError(err instanceof Error ? err.message : '站内信加载失败') }
    finally { setLoading(false) }
  }, [refreshInbox])
  useEffect(() => { setLoading(true); void load() }, [load])

  const openNotification = async (notification: AppNotification) => {
    if (!notification.readAt) {
      setNotifications(items => items.map(item => item.id === notification.id ? { ...item, readAt: Date.now() } : item))
      try { await api(`/notifications/${notification.id}/read`, json('POST', {})); await refreshInbox() }
      catch { toast.error('标记已读失败，请稍后重试'); await load() }
    }
    if (notification.type === 'ticket-new' && user?.role !== 'user' && notification.ticketId) {
      try {
        setActiveTicket(await api<ProjectTicket>(`/studio/tickets/${notification.ticketId}`))
        setReply('')
      } catch (err) { toast.error(err instanceof Error ? err.message : '工单读取失败') }
    } else if (notification.ticketId) setTab('tickets')
    else if (notification.operatorId) { await refresh(); openOperator(notification.operatorId) }
  }
  const sendReply = async () => {
    if (!activeTicket || reply.trim().length < 2) return
    setReplying(true)
    try {
      await api(`/studio/tickets/${activeTicket.id}/replies`, json('POST', { message: reply }))
      toast.success('回复已发送给提交人')
      setActiveTicket(null)
      await Promise.all([load(), refreshInbox()])
    } catch (err) { toast.error(err instanceof Error ? err.message : '回复失败') }
    finally { setReplying(false) }
  }
  const readAll = async () => {
    try {
      await api('/notifications/read-all', json('POST', {}))
      setNotifications(items => items.map(item => ({ ...item, readAt: item.readAt || Date.now() })))
      await refreshInbox()
      toast.success('全部通知已标记为已读')
    } catch (err) { toast.error(err instanceof Error ? err.message : '操作失败') }
  }
  const unanswered = tickets.filter(ticket => ticket.status === 'open').length
  return (
    <div className="page-pad inbox-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">TICKET DESK / 工单中心</div><h1>每一份反馈，都有回音<span>。</span></h1><p>尺寸、分件、打印与授权问题都在这里流转。开源作者与用户围绕同一份图纸协作，处理状态与结果公开可查。</p></div>
        <div className="inbox-total"><BellRing size={24} /><strong>{unreadCount}</strong><span>未读工单通知</span></div>
      </section>
      <div className="inbox-toolbar">
        <div className="view-tabs" aria-label="工单中心栏目"><button className={tab === 'notifications' ? 'active' : ''} aria-pressed={tab === 'notifications'} onClick={() => setTab('notifications')}><Bell size={16} />通知<span>{notifications.length}</span></button><button className={tab === 'tickets' ? 'active' : ''} aria-pressed={tab === 'tickets'} onClick={() => setTab('tickets')}><MessagesSquare size={16} />我的工单{unanswered > 0 && <span>{unanswered}</span>}</button></div>
        {tab === 'notifications' ? <button className="button secondary small" onClick={readAll} disabled={!unreadCount}><CheckCheck size={15} />全部已读</button> : <span className="toolbar-note">针对具体项目提交的反馈与回复</span>}
      </div>
      {error && <div className="form-error" role="alert">{error}<button className="text-button" onClick={() => void load()}>重新加载</button></div>}
      {loading ? <div className="page-empty"><Bell size={32} /><p>正在接收工单与通知…</p></div> : tab === 'notifications' ? (
        notifications.length ? <div className="inbox-list">{notifications.map(notification => {
          const Icon = icons[notification.type] || BellRing
          return <button className={`inbox-item ${notification.readAt ? '' : 'unread'}`} key={notification.id} onClick={() => void openNotification(notification)}><span className="inbox-icon"><Icon size={21} /></span><span className="inbox-copy"><span><strong>{notification.title}</strong><time>{formatTime(notification.createdAt)}</time></span><p>{notification.body}</p><small>{notification.ticketId ? '查看工单与回复' : notification.operatorId ? '查看对应档案' : '点击标记已读'}</small></span>{!notification.readAt && <i aria-label="未读" />}</button>
        })}</div> : <div className="page-empty"><HeartHandshake size={40} strokeWidth={1.2} /><h2>这里暂时很安静</h2><p>许愿的形态开源、返图完成审核或工单收到回复时，工单中心会第一时间通知你。</p></div>
      ) : tickets.length ? <div className="ticket-list">{tickets.map(ticket => <TicketThread key={ticket.id} ticket={ticket} onOpenOperator={openOperator} />)}</div> : <div className="page-empty"><MessagesSquare size={40} strokeWidth={1.2} /><h2>还没有项目工单</h2><p>在干员图鉴中打开一个开源项目，点击“反馈”即可向创作者描述问题。</p></div>}
      <Modal open={Boolean(activeTicket)} onClose={() => setActiveTicket(null)} title={`处理工单 #${activeTicket?.id || ''}`} description="CREATOR SUPPORT / 回复将通知提交人" size="md">
        {activeTicket && <div className="inbox-ticket-work"><TicketThread ticket={activeTicket} onOpenOperator={openOperator} /><ReplyForm value={reply} onChange={setReply} onSubmit={() => void sendReply()} pending={replying} /></div>}
      </Modal>
    </div>
  )
}