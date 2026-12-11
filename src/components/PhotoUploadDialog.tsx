import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, ImagePlus, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { api, json } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import type { PropItem } from '@/types'

async function imageDataUrl(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('请上传 PNG、JPG 或 WebP 图片')
  if (file.size > 12 * 1024 * 1024) throw new Error('原始图片不能超过 12 MB')
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('图片读取失败，请重新选择'))
    reader.readAsDataURL(file)
  })
  if (original.length <= 2_800_000) return original
  const bitmap = await createImageBitmap(file)
  try {
    let width = bitmap.width
    let height = bitmap.height
    const ratio = Math.min(1, 1600 / Math.max(width, height))
    width = Math.round(width * ratio)
    height = Math.round(height * ratio)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器无法处理图片')
    for (let attempt = 0; attempt < 5; attempt += 1) {
      canvas.width = width
      canvas.height = height
      context.drawImage(bitmap, 0, 0, width, height)
      const result = canvas.toDataURL('image/webp', 0.82)
      if (result.length <= 2_800_000) return result
      width = Math.round(width * 0.75)
      height = Math.round(height * 0.75)
    }
    throw new Error('图片内容过大，请裁剪后再上传')
  } finally { bitmap.close() }
}

export default function PhotoUploadDialog({ open, prop, operatorName, skinName, onClose, onUploaded }: {
  open: boolean
  prop: PropItem | null
  operatorName?: string
  skinName?: string
  onClose: () => void
  onUploaded: () => void | Promise<void>
}) {
  const { data, openOperator } = useApp()
  const [propId, setPropId] = useState('')
  const [image, setImage] = useState('')
  const [caption, setCaption] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const operators = [...(data?.operators || []), ...(data?.derivatives || [])]
  const projects = operators.flatMap(operator => operator.skins.flatMap(skin => skin.props.map(item => ({ item, label: `${operator.name} · ${skin.name} / ${item.title}` }))))
  const current = prop || projects.find(project => String(project.item.id) === propId)?.item
  const currentLabel = prop ? `${operatorName} · ${skinName} / ${prop.title}` : projects.find(project => String(project.item.id) === propId)?.label
  const currentOperatorId = current ? operators.find(operator => operator.skins.some(skin => skin.id === current.skinId))?.id : undefined

  useEffect(() => {
    if (!open) return
    setPropId(prop ? String(prop.id) : '')
    setImage('')
    setCaption('')
    setError('')
  }, [open, prop])
  const chooseImage = async (file?: File) => {
    if (!file) return
    setError('')
    try { setImage(await imageDataUrl(file)) }
    catch (err) { setError(err instanceof Error ? err.message : '图片处理失败'); setImage('') }
    finally { if (inputRef.current) inputRef.current.value = '' }
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const id = Number(prop?.id || propId)
    if (!id) return setError('请选择对应的开源项目')
    if (!image) return setError('请选择一张返图')
    setPending(true)
    setError('')
    try {
      await api('/photos', json('POST', { propId: id, image, caption }))
      toast.success('返图已提交，审核通过后会公开展示')
      await onUploaded()
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : '返图上传失败') }
    finally { setPending(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="上传作品返图" description="SHOW YOUR BUILD / 经管理员审核后公开展示" size="sm">
      <form className="form-stack" onSubmit={submit}>
        {prop ? <div className="upload-project"><Camera size={20} /><span>{currentLabel}<small>BY {prop.creatorName}</small></span></div> : <label>对应开源项目<select value={propId} onChange={event => setPropId(event.target.value)} required><option value="">选择你制作的开源道具</option>{projects.map(project => <option key={project.item.id} value={project.item.id}>{project.label}</option>)}</select></label>}
        {currentOperatorId && !prop && <button type="button" className="text-button" onClick={() => { onClose(); openOperator(currentOperatorId) }}>查看项目说明</button>}
        <input className="photo-file-input" ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void chooseImage(event.target.files?.[0])} aria-label="选择返图图片" />
        {image ? <div className="photo-preview"><img src={image} alt="待上传返图预览" /><button type="button" className="icon-button" onClick={() => setImage('')} aria-label="移除返图"><X size={19} /></button></div> : <button type="button" className="photo-dropzone" onClick={() => inputRef.current?.click()}><ImagePlus size={32} strokeWidth={1.2} /><strong>选择你的制作返图</strong><span>PNG、JPG、WebP，原图不超过 12 MB</span><small>大图会在浏览器内自动压缩后上传</small></button>}
        <label>返图说明 <span className="optional">选填</span><textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={300} placeholder="分享打印材料、组装心得或涂装过程…" /></label>
        <p className="moderation-note">请上传自己的实际制作成果，不要包含联系方式、他人隐私或与项目无关的内容。</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button primary wide" disabled={pending || !image}>{pending ? '正在上传…' : '提交审核'}<Send size={16} /></button>
      </form>
    </Modal>
  )
}
