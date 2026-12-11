import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ExternalLink, Images, Users } from 'lucide-react'
import { useApp } from '@/context/AppContext'

export default function CreatorProfile() {
  const { id } = useParams()
  const { data } = useApp()
  const creator = data?.creators.find(item => String(item.id) === id) || null
  const works = useMemo(() => {
    if (!creator) return []
    const all = [...(data?.operators || []), ...(data?.derivatives || [])]
    return all.flatMap(operator => operator.skins.flatMap(skin => skin.props
      .filter(prop => prop.creatorId === creator.id)
      .map(prop => ({ ...prop, operatorName: operator.name, operatorId: operator.id, skinName: skin.name }))))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  }, [creator, data])
  const operatorCount = new Set(works.map(work => work.operatorId)).size
  if (!creator) {
    return <div className="page-empty creator-profile-empty"><Users size={38} strokeWidth={1.2} /><h2>没有找到这位创作者</h2><p>档案可能已被移除，或链接有误。</p><Link className="button primary" to="/creators">返回创作者名录</Link></div>
  }
  return (
    <div className="page-pad creator-profile-page">
      <div className="creator-profile-top">
        <Link to="/creators" className="creator-profile-back"><ArrowLeft size={15} />创作者名录</Link>
        <span className="section-code">MAKER PROFILE / 创作者档案</span>
      </div>
      <section className="studio-profile">
        <header className="studio-profile-hero">
          <img src={creator.avatar} alt={creator.name + '头像'} />
          <div className="studio-profile-copy">
            <div className="section-code">PUBLIC MAKER PROFILE</div>
            <h2>{creator.name}</h2>
            <p>{creator.bio || '这位创作者还没有填写简介。'}</p>
            <div className="studio-profile-links">
              {creator.makerworldUrl && <a href={creator.makerworldUrl} target="_blank" rel="noreferrer">MakerWorld<ExternalLink size={12} /></a>}
              {creator.xhsUrl && <a href={creator.xhsUrl} target="_blank" rel="noreferrer">小红书<ExternalLink size={12} /></a>}
              {creator.bilibiliUrl && <a href={creator.bilibiliUrl} target="_blank" rel="noreferrer">B 站<ExternalLink size={12} /></a>}
            </div>
          </div>
          <span className="creator-public-badge">档案作者</span>
        </header>
        <div className="creator-public-stats">
          <div><Images size={16} /><strong>{works.length}</strong><span>公开作品</span></div>
          <div><Users size={16} /><strong>{operatorCount}</strong><span>关联干员</span></div>
          <div><span>入驻方式</span><strong>公开档案</strong><span>由创作者维护</span></div>
        </div>
        <div className="studio-profile-grid">
          <section className="studio-profile-card">
            <div className="panel-heading"><div><span>CONTACT</span><h2>联系方式</h2></div></div>
            <dl className="studio-profile-contact">
              <div><dt>微信</dt><dd>{creator.wechatId || '未填写'}</dd></div>
              <div><dt>QQ</dt><dd>{creator.qq || '未填写'}</dd></div>
              <div><dt>公开邮箱</dt><dd>{creator.email || '未公开'}</dd></div>
            </dl>
            {creator.wechatQr ? <img className="studio-profile-qr" src={creator.wechatQr} alt="微信二维码" /> : null}
            <p className="studio-profile-note">联系创作者时，请说明来意与作品来源。</p>
          </section>
          <section className="studio-profile-card">
            <div className="panel-heading"><div><span>PUBLIC PROJECTS</span><h2>公开作品</h2></div><span className="profile-count">{works.length} 项</span></div>
            <div className="creator-work-scroll" tabIndex={0} aria-label="创作者公开作品列表，可滚动查看更多">
              {works.map(work => (
                <a key={work.id} href={work.url} target="_blank" rel="noreferrer">
                  <span><strong>{work.title}</strong><small>{work.operatorName} · {work.skinName}</small></span>
                  <ExternalLink size={13} />
                </a>
              ))}
              {!works.length && <p className="muted-copy">这位创作者还没有公开作品。</p>}
            </div>
            <p className="creator-work-hint">可向下滚动查看全部作品 · 共 {works.length} 项</p>
          </section>
        </div>
      </section>
    </div>
  )
}
