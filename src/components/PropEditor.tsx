import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Box, CloudDownload } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import type { PropCategory, PropType, StudioProp } from '@/types'

export default function PropEditor({ open, onClose, prop, adminMode, onSaved }: { open: boolean; onClose: () => void; prop: StudioProp | null; adminMode: boolean; onSaved: () => Promise<void> }) {
  const { data, user } = useApp()
  const initialOperator = useMemo(() => [...(data?.operators || []), ...(data?.derivatives || [])].find(op => op.skins.some(skin => skin.id === prop?.skinId))?.id || data?.operators[0]?.id || data?.derivatives[0]?.id || '', [data, prop])
  const [operatorId, setOperatorId] = useState(initialOperator)
  const [skinId, setSkinId] = useState('')
  const [creatorId, setCreatorId] = useState(0)
  const [title, setTitle] = useState('')
  const [type, setType] = useState<PropType>('makerworld')
  const [category, setCategory] = useState<PropCategory>('accessory')
  const [url, setUrl] = useState('')
  const [extractionCode, setExtractionCode] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!open) return
    setOperatorId(initialOperator)
    setSkinId(prop?.skinId || '')
    setCreatorId(prop?.creatorId || user?.creatorId || data?.creators[0]?.id || 0)
    setTitle(prop?.title || '')
    setType(prop?.type || 'makerworld')
    setCategory(prop?.category || 'accessory')
    setUrl(prop?.url || '')
    setExtractionCode(prop?.extractionCode || '')
    setDescription(prop?.description || '')
    setError('')
  }, [open, prop, initialOperator, user, data])
  const operator = [...(data?.operators || []), ...(data?.derivatives || [])].find(op => op.id === operatorId)
  const skins = operator?.skins || []
  useEffect(() => {
    if (open && skins.length && !skins.some(skin => skin.id === skinId)) setSkinId(skins[0].id)
  }, [operatorId, skins, skinId, open])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const base = adminMode ? '/admin/props' : '/creator/props'
      await api(prop ? `${base}/${prop.id}` : base, json(prop ? 'PATCH' : 'POST', { skinId, creatorId, title, type, category, url, extractionCode, description }))
      await onSaved()
      toast.success(prop ? '道具链接已更新' : '新道具已发布到干员档案')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : '保存失败') }
    finally { setPending(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={prop ? '编辑开源道具' : '发布开源道具'} description="链接将立即显示在对应干员形态下" size="md">
      <form className="form-stack prop-editor" onSubmit={submit}>
        <div className="form-grid-2">
          <label>干员／衍生品<select value={operatorId} onChange={e => setOperatorId(e.target.value)}>{[...(data?.operators || []), ...(data?.derivatives || [])].map(op => <option key={op.id} value={op.id}>{op.name} / {op.profession}</option>)}</select></label>
          <label>形态<select value={skinId} onChange={e => setSkinId(e.target.value)} required>{skins.map(skin => <option key={skin.id} value={skin.id}>{skin.name}{skin.props.length ? `（已有 ${skin.props.length} 项）` : '（等待开源）'}</option>)}</select></label>
        </div>
        {adminMode && <label>署名创作者<select value={creatorId} onChange={e => setCreatorId(Number(e.target.value))}>{data?.creators.map(creator => <option key={creator.id} value={creator.id}>{creator.name}</option>)}</select></label>}
        <label>道具名称<input value={title} onChange={e => setTitle(e.target.value)} placeholder="例如：影霄·佩剑分色打印组件" minLength={2} required /></label>
        <label>项目分类<select value={category} onChange={e => setCategory(e.target.value as PropCategory)}><option value="weapon">武器</option><option value="accessory">配饰</option></select></label>
        <div className="link-type-picker">
          <button type="button" className={type === 'makerworld' ? 'active' : ''} onClick={() => setType('makerworld')}><Box size={19} /><span>MakerWorld<small>模型托管页面链接</small></span></button>
          <button type="button" className={type === 'baidu' ? 'active' : ''} onClick={() => setType('baidu')}><CloudDownload size={19} /><span>百度网盘<small>分享链接与提取码</small></span></button>
        </div>
        <label>{type === 'makerworld' ? 'MakerWorld 链接' : '百度网盘链接'}<input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder={type === 'makerworld' ? 'https://makerworld.com/…' : 'https://pan.baidu.com/s/…'} required /></label>
        {type === 'baidu' && <label>提取码<input value={extractionCode} onChange={e => setExtractionCode(e.target.value)} placeholder="例如：ARKF" maxLength={20} /></label>}
        <label>项目说明<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="打印建议、适配版本、零件说明或授权提示…" rows={4} /></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>取消</button><button className="button primary" disabled={pending}>{pending ? '正在保存…' : prop ? '保存修改' : '确认发布'}</button></div>
      </form>
    </Modal>
  )
}
