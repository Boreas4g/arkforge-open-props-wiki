import { useEffect, useState } from 'react'
import { ExternalLink, Heart, PackageOpen, Box, Camera, CloudDownload, ArrowUpRight, Copy, MessagesSquare } from 'lucide-react'
import { toast } from 'sonner'
import Modal from './Modal'
import PhotoUploadDialog from './PhotoUploadDialog'
import FeedbackDialog from './FeedbackDialog'
import { useApp } from '@/context/AppContext'
import type { PropCategory, PropItem } from '@/types'

function PropGroup({ category, title, english, items, openCreator, copyCode, openPhoto, openFeedback }: {
  category: PropCategory
  title: string
  english: string
  items: PropItem[]
  openCreator: (id: number) => void
  copyCode: (code: string) => void
  openPhoto: (prop: PropItem) => void
  openFeedback: (prop: PropItem) => void
}) {
  if (!items.length) return null
  return (
    <section className="prop-group" data-category={category}>
      <div className="prop-group-heading"><div><span>{english}</span><h3>{title}</h3></div><strong>{String(items.length).padStart(2, '0')}</strong></div>
      <div className="prop-list">
        {items.map(prop => (
          <article className="prop-row" key={prop.id}>
            <div className="prop-type-icon">{prop.type === 'makerworld' ? <Box size={22} /> : <CloudDownload size={22} />}</div>
            <div className="prop-main">
              <div className="prop-labels"><span>{prop.type === 'makerworld' ? 'MAKERWORLD' : '百度网盘'}</span>{prop.isDemo && <i>演示项目</i>}</div>
              <h4>{prop.title}</h4>
              <button className="creator-inline" onClick={() => openCreator(prop.creatorId)}>BY {prop.creatorName}<ArrowUpRight size={12} /></button>
              <p>{prop.description}</p>
            </div>
            <div className="prop-actions">
              {prop.extractionCode && <button className="extract-code" onClick={() => copyCode(prop.extractionCode)}>提取码 {prop.extractionCode}<Copy size={12} /></button>}
              <a className="button primary" href={prop.url} target="_blank" rel="noreferrer">获取图纸<ExternalLink size={14} /></a>
              <div className="prop-community-actions"><button onClick={() => openPhoto(prop)}><Camera size={13} />返图</button><button onClick={() => openFeedback(prop)}><MessagesSquare size={13} />反馈</button></div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default function OperatorDialog() {
  const { selectedOperator: operator, closeOperator, openCreator, wishedSkinIds, toggleWish } = useApp()
  const [activeSkinId, setActiveSkinId] = useState('')
  const [wishing, setWishing] = useState(false)
  const [photoProp, setPhotoProp] = useState<PropItem | null>(null)
  const [feedbackProp, setFeedbackProp] = useState<PropItem | null>(null)
  useEffect(() => {
    if (operator) setActiveSkinId((operator.skins.find(skin => skin.props.length) || operator.skins[0])?.id || '')
    setPhotoProp(null)
    setFeedbackProp(null)
  }, [operator?.id])
  if (!operator) return null
  const activeSkin = operator.skins.find(skin => skin.id === activeSkinId) || operator.skins[0]
  const wish = async () => {
    if (!activeSkin) return
    setWishing(true)
    try { await toggleWish(activeSkin.id) } catch { /* toast handled by context */ }
    finally { setWishing(false) }
  }
  const copyCode = async (code: string) => {
    try { await navigator.clipboard.writeText(code); toast.success('提取码已复制') }
    catch { toast.error('复制失败，请手动复制提取码') }
  }
  return (
    <>
      <Modal open={Boolean(operator)} onClose={closeOperator} title={`${operator.name} · 开源档案`} description={`${operator.nameEn || 'OPERATOR'} / ${operator.profession} / ${operator.faction}`} size="xl">
        <div className="operator-dialog-body">
          <section className="operator-art">
            <div className="operator-art-index">NO.{operator.id.replace('char-', '').toUpperCase()}</div>
            <img src={activeSkin?.image || operator.avatar} onError={event => { if (event.currentTarget.src !== location.origin + operator.avatar) event.currentTarget.src = operator.avatar }} alt={`${operator.name}${activeSkin?.name || ''}立绘`} />
            <div className="operator-art-copy">
              <div className="rarity">{'★'.repeat(operator.rarity)}</div>
              <h2>{operator.name}</h2>
              <p>{operator.nameEn}</p>
              <div className="art-completion"><span>开源完成度</span><strong>{operator.completion}%</strong><div><i style={{ width: `${operator.completion}%` }} /></div></div>
              <a href={activeSkin?.sourceUrl || operator.prtsUrl} target="_blank" rel="noreferrer">查看 PRTS 原始资料 <ExternalLink size={13} /></a>
            </div>
          </section>
          <section className="operator-resources">
            <div className="resource-summary">
              <div><span>已开源形态</span><strong>{operator.openSkins}<small> / {operator.totalSkins}</small></strong></div>
              <div><span>开源项目</span><strong>{operator.projectCount}<small> 个</small></strong></div>
              <div><span>等待许愿</span><strong>{operator.wishCount}<small> 人</small></strong></div>
            </div>
            <div className="skin-tabs" role="tablist" aria-label="干员形态">
              {operator.skins.map((skin, index) => (
                <button key={skin.id} role="tab" aria-selected={skin.id === activeSkin?.id} className={skin.id === activeSkin?.id ? 'active' : ''} onClick={() => setActiveSkinId(skin.id)}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{skin.name}</strong>
                  <small>{skin.props.length ? `${skin.props.length} 个开源项目` : `${skin.wishCount} 人许愿`}</small>
                  <i className={skin.props.length ? 'open-dot' : 'empty-dot'} />
                </button>
              ))}
            </div>
            <div className="skin-resource-detail">
              <div className="detail-heading"><div><span>SELECTED FORM</span><h3>{activeSkin?.name}</h3></div><span>{activeSkin?.props.length ? 'OPEN SOURCED' : 'AWAITING MAKER'}</span></div>
              {activeSkin?.props.length ? (
                <div className="prop-groups">
                  <PropGroup category="weapon" title="武器" english="WEAPONS" items={activeSkin.props.filter(prop => prop.category === 'weapon')} openCreator={openCreator} copyCode={copyCode} openPhoto={setPhotoProp} openFeedback={setFeedbackProp} />
                  <PropGroup category="accessory" title="配饰" english="ACCESSORIES" items={activeSkin.props.filter(prop => prop.category === 'accessory')} openCreator={openCreator} copyCode={copyCode} openPhoto={setPhotoProp} openFeedback={setFeedbackProp} />
                </div>
              ) : (
                <div className="empty-resource">
                  <PackageOpen size={38} strokeWidth={1.2} />
                  <h4>这个形态，还在等一份开源图纸</h4>
                  <p>许下愿望，让创作者看见真实需求。再次点击可取消许愿。</p>
                  <button className={`button wish-button ${wishedSkinIds.has(activeSkin?.id || '') ? 'wished' : ''}`} onClick={wish} disabled={wishing}>
                    <Heart size={18} fill={wishedSkinIds.has(activeSkin?.id || '') ? 'currentColor' : 'none'} />
                    {wishedSkinIds.has(activeSkin?.id || '') ? '已许愿' : '为这个形态许愿'}
                    <span>{activeSkin?.wishCount || 0} 人</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </Modal>
      <PhotoUploadDialog open={Boolean(photoProp)} prop={photoProp} operatorName={operator.name} skinName={activeSkin?.name} onClose={() => setPhotoProp(null)} onUploaded={() => undefined} />
      <FeedbackDialog prop={feedbackProp} operatorName={operator.name} skinName={activeSkin?.name || ''} onClose={() => setFeedbackProp(null)} />
    </>
  )
}
