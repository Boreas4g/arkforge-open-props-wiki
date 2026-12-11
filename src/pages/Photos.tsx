import { useCallback, useEffect, useMemo, useState } from 'react'
import { Camera, ImagePlus, Images, Search, Upload, UserRound } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { api } from '@/lib/api'
import type { CommunityPhoto } from '@/types'
import { photoStatusText } from '@/types'
import { formatTime } from '@/lib/format'
import Modal from '@/components/Modal'
import PhotoUploadDialog from '@/components/PhotoUploadDialog'

export default function Photos() {
  const { openOperator } = useApp()
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [photos, setPhotos] = useState<CommunityPhoto[]>([])
  const [mine, setMine] = useState<CommunityPhoto[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [selected, setSelected] = useState<CommunityPhoto | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const [publicPhotos, myPhotos] = await Promise.all([api<CommunityPhoto[]>('/photos'), api<CommunityPhoto[]>('/photos/mine')])
      setPhotos(publicPhotos)
      setMine(myPhotos)
    } catch (err) { setError(err instanceof Error ? err.message : '返图加载失败') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { setLoading(true); void load() }, [load])
  const shown = useMemo(() => (scope === 'all' ? photos : mine).filter(photo => !search || `${photo.operatorName}${photo.skinName}${photo.title}${photo.creatorName}${photo.caption}`.toLowerCase().includes(search.toLowerCase())), [scope, photos, mine, search])
  const pending = mine.filter(photo => photo.status === 'pending').length
  return (
    <div className="page-pad photos-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">BUILD GALLERY / 返图专区</div><h1>图纸落地，作品相见<span>。</span></h1><p>从一份开源文件，到一件真实道具。上传你的制作成果，也为下一位创作者留下参考。</p></div>
        <button className="button primary" onClick={() => setUploadOpen(true)}><Upload size={17} />上传返图</button>
      </section>
      <div className="photos-toolbar">
        <div className="view-tabs" aria-label="返图范围"><button className={scope === 'all' ? 'active' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}><Images size={16} />全部返图<span>{photos.length}</span></button><button className={scope === 'mine' ? 'active' : ''} aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}><UserRound size={16} />我的返图{pending > 0 && <span>{pending} 待审</span>}</button></div>
        <div className="filter-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索干员、道具或创作者" aria-label="搜索返图" /></div>
      </div>
      {error && <div className="form-error" role="alert">{error}<button className="text-button" onClick={() => void load()}>重新加载</button></div>}
      {loading ? <div className="page-empty"><Camera size={38} strokeWidth={1.2} /><p>正在读取返图档案…</p></div> : shown.length ? <div className="photo-grid">{shown.map(photo => <article className="photo-card" key={photo.id}>
        <button className="photo-card-image" onClick={() => setSelected(photo)} aria-label={`查看${photo.title}的返图`}><img src={photo.image} alt={photo.caption || `${photo.operatorName}${photo.title}制作返图`} loading="lazy" />{scope === 'mine' && <span className={`status-badge ${photo.status}`}>{photoStatusText[photo.status]}</span>}<i>VIEW BUILD</i></button>
        <div className="photo-card-copy"><span>{photo.operatorName} · {photo.skinName}</span><h2>{photo.title}</h2><p>{photo.caption || '从开源图纸到实体作品的一次完整呈现。'}</p><div><button className="text-button" onClick={() => openOperator(photo.operatorId)}>查看开源项目</button><time>{formatTime(photo.createdAt)}</time></div>{photo.status === 'rejected' && photo.reviewNote && <p className="review-reason">审核说明：{photo.reviewNote}</p>}</div>
      </article>)}</div> : <div className="page-empty"><Images size={40} strokeWidth={1.2} /><h2>{search ? '没有找到匹配的返图' : scope === 'mine' ? '你还没有上传返图' : '第一张作品返图，等你来发布'}</h2><p>{scope === 'all' && !search ? '制作过这里的开源道具？上传实物照片，审核通过后会出现在这里。' : '选择对应项目，上传你的实际制作成果。'}</p><button className="button primary" onClick={() => { if (search) setSearch(''); else setUploadOpen(true) }}>{search ? '清除搜索' : <><ImagePlus size={17} />上传返图</>}</button></div>}
      <PhotoUploadDialog open={uploadOpen} prop={null} onClose={() => setUploadOpen(false)} onUploaded={load} />
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title || '作品返图'} description={selected ? `${selected.operatorName} · ${selected.skinName} / BY ${selected.creatorName}` : ''} size="lg">
        {selected && <div className="photo-detail"><img src={selected.image} alt={selected.caption || `${selected.title}制作返图`} /><div><span className="section-code">COMMUNITY BUILD</span><p>{selected.caption || '创作者没有留下额外说明。'}</p><span>上传于 {formatTime(selected.createdAt)}</span><button className="button primary" onClick={() => { const id = selected.operatorId; setSelected(null); openOperator(id) }}>获取对应开源图纸</button></div></div>}
      </Modal>
    </div>
  )
}
