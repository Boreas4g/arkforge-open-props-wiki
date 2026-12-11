import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Camera, Heart, ImagePlus, Images, MessagesSquare, Search, Upload, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { api, json } from '@/lib/api'
import type { CommunityPhoto } from '@/types'
import { photoStatusText } from '@/types'
import PhotoUploadDialog from '@/components/PhotoUploadDialog'
import PhotoDialog from '@/components/PhotoDialog'
import SocialAuthor from '@/components/SocialAuthor'
import { useMasonry } from '@/hooks/use-masonry'

export default function Photos() {
  const { openOperator, user } = useApp()
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [photos, setPhotos] = useState<CommunityPhoto[]>([])
  const [mine, setMine] = useState<CommunityPhoto[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [selected, setSelected] = useState<CommunityPhoto | null>(null)
  const [likeIds, setLikeIds] = useState<Set<number>>(new Set())

  const load = useCallback(async () => {
    setError('')
    try {
      const [publicPhotos, myPhotos] = await Promise.all([api<CommunityPhoto[]>('/photos'), api<CommunityPhoto[]>('/photos/mine')])
      setPhotos(publicPhotos)
      setMine(myPhotos)
      setSelected(current => current ? publicPhotos.find(photo => photo.id === current.id) || myPhotos.find(photo => photo.id === current.id) || current : null)
    } catch (err) { setError(err instanceof Error ? err.message : '返图加载失败') }
    finally { setLoading(false) }
  }, [user?.id, user?.activeRole])
  useEffect(() => { setLoading(true); void load() }, [load])
  const changePhoto = useCallback((id: number, patch: Partial<CommunityPhoto>) => {
    setPhotos(items => items.map(item => item.id === id ? { ...item, ...patch } : item))
    setMine(items => items.map(item => item.id === id ? { ...item, ...patch } : item))
    setSelected(item => item?.id === id ? { ...item, ...patch } : item)
  }, [])
  const toggleLike = useCallback(async (photo: CommunityPhoto) => {
    if (likeIds.has(photo.id) || photo.status !== 'approved') return
    const previous = { liked: photo.liked, likeCount: photo.likeCount }
    setLikeIds(items => new Set(items).add(photo.id))
    changePhoto(photo.id, { liked: !photo.liked, likeCount: Math.max(0, photo.likeCount + (photo.liked ? -1 : 1)) })
    try {
      const result = await api<{ liked: boolean; likeCount: number }>(`/photos/${photo.id}/like`, json('POST', {}))
      changePhoto(photo.id, result)
    } catch (err) {
      changePhoto(photo.id, previous)
      toast.error(err instanceof Error ? err.message : '点赞失败，请重试')
    } finally { setLikeIds(items => { const next = new Set(items); next.delete(photo.id); return next }) }
  }, [changePhoto, likeIds])
  const changeCommentCount = useCallback((id: number, commentCount: number) => changePhoto(id, { commentCount }), [changePhoto])
  const shown = useMemo(() => (scope === 'all' ? photos : mine).filter(photo => !search || `${photo.operatorName}${photo.skinName}${photo.title}${photo.creatorName}${photo.uploaderId}${photo.caption}`.toLowerCase().includes(search.toLowerCase())), [scope, photos, mine, search])
  const photoGridRef = useMasonry(shown)
  const navigate = (direction: number) => {
    if (!selected || shown.length < 2) return
    const index = shown.findIndex(photo => photo.id === selected.id)
    setSelected(shown[(Math.max(0, index) + direction + shown.length) % shown.length])
  }
  const pending = mine.filter(photo => photo.status === 'pending').length
  return (
    <div className="page-pad photos-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">BUILD GALLERY / 返图专区</div><h1>图纸落地，作品相见<span>。</span></h1><p>分享实物、交流装配经验。每一份返图都标注上传者，喜欢就点个赞，遇到问题一起聊聊。</p></div>
        <button className="button primary" onClick={() => setUploadOpen(true)}><Upload size={17} />上传返图</button>
      </section>
      <div className="photos-toolbar">
        <div className="view-tabs" aria-label="返图范围"><button className={scope === 'all' ? 'active' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}><Images size={16} />全部返图<span>{photos.length}</span></button><button className={scope === 'mine' ? 'active' : ''} aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}><UserRound size={16} />我的返图{pending > 0 && <span>{pending} 待审</span>}</button></div>
        <div className="filter-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索返图、干员或上传人" aria-label="搜索返图" /></div>
      </div>
      {error && <div className="form-error" role="alert">{error}<button className="text-button" onClick={() => void load()}>重新加载</button></div>}
      {loading ? <div className="page-empty"><Camera size={38} strokeWidth={1.2} /><p>正在读取返图档案…</p></div> : shown.length ? <div className="photo-grid" ref={photoGridRef}>{shown.map(photo => <article className="photo-card" key={photo.id}>
        <button className="photo-card-image" onClick={() => setSelected(photo)} aria-label={`查看${photo.title}的返图`}><img src={photo.image} alt={photo.caption || `${photo.operatorName}${photo.title}制作返图`} loading="lazy" onLoad={event => event.currentTarget.classList.add('is-loaded')} onError={event => event.currentTarget.classList.add('is-loaded')} />{scope === 'mine' && <span className={`status-badge ${photo.status}`}>{photoStatusText[photo.status]}</span>}<i>查看作品与评论</i></button>
        <div className="photo-card-copy">
          <span className="photo-card-operator">{photo.operatorName} · {photo.skinName}</span>
          <h2>{photo.caption || photo.title}</h2>
          <button className="photo-project-link" onClick={() => openOperator(photo.operatorId)}>{photo.title}<ArrowUpRight size={12} /></button>
          <div className="photo-card-footer"><SocialAuthor id={photo.uploaderId} name={photo.uploaderName} /><div className="photo-social-actions"><button className={photo.liked ? 'liked' : ''} onClick={() => void toggleLike(photo)} disabled={likeIds.has(photo.id) || photo.status !== 'approved'} aria-label={`${photo.liked ? '取消点赞' : '点赞'}，${photo.likeCount}次`}><Heart size={16} fill={photo.liked ? 'currentColor' : 'none'} /><span>{photo.likeCount}</span></button><button onClick={() => setSelected(photo)} aria-label={`查看评论，${photo.commentCount}条`}><MessagesSquare size={16} /><span>{photo.commentCount}</span></button></div></div>
          {photo.status === 'rejected' && photo.reviewNote && <p className="review-reason">审核说明：{photo.reviewNote}</p>}
        </div>
      </article>)}</div> : <div className="page-empty"><Images size={40} strokeWidth={1.2} /><h2>{search ? '没有找到匹配的返图' : scope === 'mine' ? '你还没有上传返图' : '第一张作品返图，等你来发布'}</h2><p>{scope === 'all' && !search ? '制作过这里的开源道具？上传实物照片，审核通过后会出现在这里。' : '选择对应项目，上传你的实际制作成果。'}</p><button className="button primary" onClick={() => { if (search) setSearch(''); else setUploadOpen(true) }}>{search ? '清除搜索' : <><ImagePlus size={17} />上传返图</>}</button></div>}
      <PhotoUploadDialog open={uploadOpen} prop={null} onClose={() => setUploadOpen(false)} onUploaded={load} />
      <PhotoDialog photo={selected} onClose={() => setSelected(null)} onLike={toggleLike} likePending={selected ? likeIds.has(selected.id) : false} onCommentCountChange={changeCommentCount} onOpenOperator={openOperator} onPrevious={() => navigate(-1)} onNext={() => navigate(1)} hasNavigation={shown.length > 1} />
    </div>
  )
}
