import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { ExternalLink, Copy, MessageSquare, BookOpen, Play, AtSign, Box } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import { useApp } from '@/context/AppContext'

export default function CreatorDialog() {
  const { selectedCreator: creator, closeCreator, data, openOperator } = useApp()
  const [qr, setQr] = useState('')
  useEffect(() => {
    if (!creator) return
    if (creator.wechatQr) { setQr(creator.wechatQr); return }
    if (!creator.wechatId) { setQr(''); return }
    QRCode.toDataURL(`BABELHUB WECHAT: ${creator.wechatId}`, { width: 240, margin: 1, color: { dark: '#1a1a1a', light: '#f2f0e8' } }).then(setQr).catch(() => setQr(''))
  }, [creator])
  const projects = useMemo(() => {
    if (!creator || !data) return []
    return [...data.operators, ...data.derivatives].flatMap(op => op.skins.flatMap(skin => skin.props.filter(prop => prop.creatorId === creator.id).map(prop => ({ ...prop, operatorId: op.id, operatorName: op.name, skinName: skin.name }))))
  }, [creator, data])
  if (!creator) return null
  const copy = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value)
    toast.success(`${label}已复制`)
  }
  const socials = [
    { label: 'MakerWorld', url: creator.makerworldUrl, icon: Box },
    { label: '小红书', url: creator.xhsUrl, icon: BookOpen },
    { label: '抖音', url: creator.douyinUrl, icon: Play },
    { label: 'B 站', url: creator.bilibiliUrl, icon: AtSign },
  ].filter(item => item.url)
  return (
    <Modal open={Boolean(creator)} onClose={closeCreator} title="创作者档案" description={`MAKER ID / ${String(creator.id).padStart(4, '0')}`} size="lg">
      <div className="creator-profile">
        <div className="creator-identity">
          <div className="creator-avatar-wrap"><img src={creator.avatar} alt={`${creator.name}头像`} /><span>VERIFIED MAKER</span></div>
          <h2>{creator.name}</h2>
          <p>{creator.bio || '这位创作者还没有填写个人介绍。'}</p>
          <div className="maker-stats"><div><strong>{projects.length}</strong><span>开源项目</span></div><div><strong>{new Set(projects.map(item => item.operatorId)).size}</strong><span>关联档案</span></div></div>
          <div className="social-links">
            {socials.map(({ label, url, icon: Icon }) => <a key={label} href={url} target="_blank" rel="noreferrer"><Icon size={16} />{label}<ExternalLink size={12} /></a>)}
          </div>
        </div>
        <div className="creator-contact">
          <div className="wechat-block">
            <div className="qr-frame">{qr ? <img src={qr} alt={`${creator.name}的微信二维码`} /> : <MessageSquare size={36} />}</div>
            <div><strong>微信联系</strong><span>{creator.wechatId || '未公开'}</span><small>{qr ? '二维码由公开联系方式生成' : '创作者可在后台上传微信二维码'}</small></div>
          </div>
          <button className="qq-row" onClick={() => copy(creator.qq, 'QQ 号')} disabled={!creator.qq}><span>QQ 号</span><strong>{creator.qq || '未公开'}</strong><Copy size={15} /></button>
          <div className="maker-project-list">
            <h3>公开项目 <span>{projects.length}</span></h3>
            {projects.length ? projects.slice(0, 5).map(project => (
              <button key={project.id} onClick={() => { closeCreator(); openOperator(project.operatorId) }}>
                <span>{project.operatorName} · {project.skinName}</span><strong>{project.title}</strong><ExternalLink size={14} />
              </button>
            )) : <p>创作者还没有发布项目。</p>}
          </div>
        </div>
      </div>
    </Modal>
  )
}
