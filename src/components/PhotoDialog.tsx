import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Heart, MessagesSquare, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import SocialAuthor from './SocialAuthor'
import { api, json } from '@/lib/api'
import { formatTime } from '@/lib/format'
import type { CommunityPhoto, PhotoComment } from '@/types'
import { useApp } from '@/context/AppContext'

export default function PhotoDialog({ photo, onClose, onLike, likePending, onCommentCountChange, onOpenOperator, onPrevious, onNext, hasNavigation }: {
  photo: CommunityPhoto | null
  onClose: () => void
  onLike: (photo: CommunityPhoto) => Promise<void>
  likePending: boolean
  onCommentCountChange: (photoId: number, count: number) => void
  onOpenOperator: (id: string) => void
  onPrevious: () => void
  onNext: () => void
  hasNavigation: boolean
}) {
  const { user } = useApp()
  const photoId = photo?.id
  const [comments, setComments] = useState<PhotoComment[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const loadComments = useCallback(async () => {
    if (!photoId || photo?.status !== 'approved') { setComments([]); return }
    setLoading(true)
    setError('')
    try { setComments(await api<PhotoComment[]>(`/photos/${photoId}/comments`)) }
    catch (err) { setError(err instanceof Error ? err.message : '评论加载失败') }
    finally { setLoading(false) }
  }, [photoId, photo?.status, user?.id, user?.activeRole])
  useEffect(() => { setBody(''); void loadComments() }, [loadComments])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!photo || !body.trim()) return
    setSending(true)
    try {
      const comment = await api<PhotoComment>(`/photos/${photo.id}/comments`, json('POST', { body }))
      setComments(items => [...items, comment])
      onCommentCountChange(photo.id, comments.length + 1)
      setBody('')
      toast.success('评论已发布')
    } catch (err) { toast.error(err instanceof Error ? err.message : '评论发布失败') }
    finally { setSending(false) }
  }
  const remove = async (comment: PhotoComment) => {
    if (!photo || !window.confirm('确定删除这条评论吗？')) return
    try {
      const result = await api<{ commentCount: number }>(`/photos/comments/${comment.id}`, { method: 'DELETE' })
      setComments(items => items.filter(item => item.id !== comment.id))
      onCommentCountChange(photo.id, result.commentCount)
      toast.success('评论已删除')
    } catch (err) { toast.error(err instanceof Error ? err.message : '删除评论失败') }
  }
  return (
    <Modal open={Boolean(photo)} onClose={onClose} title={photo?.title || '作品返图'} description={photo ? `${photo.operatorName} · ${photo.skinName} / BY ${photo.creatorName}` : ''} size="lg">
      {photo && <div className="social-photo-dialog">
        <div className="social-photo-media">
          <img src={photo.image} alt={photo.caption || `${photo.title}制作返图`} />
          {hasNavigation && <div className="social-photo-navigation"><button onClick={onPrevious} aria-label="上一张返图"><ChevronLeft size={22} /></button><button onClick={onNext} aria-label="下一张返图"><ChevronRight size={22} /></button></div>}
        </div>
        <section className="social-discussion" aria-label="返图详情与评论">
          <div className="social-detail-author"><SocialAuthor id={photo.uploaderId} name={photo.uploaderName} /><button className="text-button" onClick={() => { onClose(); onOpenOperator(photo.operatorId) }}>对应图纸<ArrowUpRight size={14} /></button></div>
          <div className="social-detail-caption"><h3>{photo.caption || photo.title}</h3><p>{photo.operatorName} · {photo.skinName}</p><time>{formatTime(photo.createdAt)}</time></div>
          <div className="social-detail-actions">
            <button className={photo.liked ? 'liked' : ''} onClick={() => void onLike(photo)} disabled={likePending || photo.status !== 'approved'} aria-label={photo.liked ? '取消点赞' : '点赞'}><Heart size={20} fill={photo.liked ? 'currentColor' : 'none'} /><span>{photo.likeCount}</span></button>
            <span><MessagesSquare size={20} />{photo.commentCount} 条评论</span>
          </div>
          <div className="comment-list">
            {photo.status !== 'approved' ? <p className="comment-empty">审核通过后即可点赞和评论。</p> : loading ? <p className="comment-empty">正在读取评论…</p> : error ? <div className="form-error">{error}<button className="text-button" onClick={() => void loadComments()}>重试</button></div> : comments.length ? comments.map(comment => <article className="comment-item" key={comment.id}><SocialAuthor id={comment.authorId} name={comment.authorName} /><div><p>{comment.body}</p><time>{formatTime(comment.createdAt)}</time></div>{comment.mine && <button className="comment-delete" onClick={() => void remove(comment)} aria-label={`删除评论 ${comment.id}`}><Trash2 size={14} /></button>}</article>) : <p className="comment-empty">还没有评论，来聊聊制作细节吧。</p>}
          </div>
          {photo.status === 'approved' && <form className="comment-form" onSubmit={submit}><textarea aria-label="发表评论" value={body} onChange={event => setBody(event.target.value)} maxLength={500} rows={2} placeholder="说点制作心得或想问的问题…" required /><div><span>{body.length} / 500</span><button className="button primary small" disabled={sending || !body.trim()}>{sending ? '发布中…' : '发布'}<Send size={14} /></button></div></form>}
        </section>
      </div>}
    </Modal>
  )
}
