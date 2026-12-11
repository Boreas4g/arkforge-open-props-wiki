import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Heart, ArrowUpRight, Search, HeartHandshake, BadgeCheck, Briefcase } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import WishContactDialog, { type WishContactMode } from '@/components/WishContactDialog'

export default function Wishes() {
  const { data, openOperator, wishedSkinIds, toggleWish } = useApp()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [contactTarget, setContactTarget] = useState<{ skinId: string; operatorName: string; skinName: string; mode: WishContactMode } | null>(null)
  const wishes = useMemo(() => [...(data?.operators || []), ...(data?.derivatives || [])]
    .flatMap(operator => operator.skins.filter(skin => !skin.props.length).map(skin => ({ operator, skin })))
    .filter(item => (scope === 'all' || wishedSkinIds.has(item.skin.id)) && (!search || `${item.operator.name}${item.skin.name}`.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => b.skin.wishCount - a.skin.wishCount), [data, search, scope, wishedSkinIds])
  const maxWish = useMemo(() => Math.max(1, ...wishes.map(item => item.skin.wishCount)), [wishes])
  return (
    <div className="page-pad wishes-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">WISH SIGNAL / 需求信号</div><h1>愿望，会成为下一份图纸<span>。</span></h1><p>没有开源项目的皮肤会出现在这里。人数不是承诺，却是创作者最真实的方向参考。</p></div>
        <div className="wish-total"><Heart size={24} /><strong>{scope === 'mine' ? wishedSkinIds.size : data?.stats.wishes || 0}</strong><span>{scope === 'mine' ? '我的待开源许愿' : '累计许愿信号'}</span></div>
      </section>
      <div className="wish-controls">
        <div className="view-tabs" aria-label="许愿范围"><button aria-pressed={scope === 'all'} className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>全部许愿</button><button aria-pressed={scope === 'mine'} className={scope === 'mine' ? 'active' : ''} onClick={() => setScope('mine')}><Heart size={15} />我许愿的<span>{wishedSkinIds.size}</span></button></div>
        <div className="wish-search filter-search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索干员或皮肤" aria-label="搜索许愿皮肤" /></div>
      </div>
      {wishes.length ? <div className="wish-table">
        <div className="wish-table-head"><span>干员 / 皮肤</span><span>许愿进度</span><span>操作</span><span className="wish-head-side" aria-hidden="true" /></div>
        {wishes.slice(0, 100).map(({ operator, skin }, index) => (
          <div className="wish-row" key={skin.id}>
            <div className="wish-main">
              <button className="wish-operator" onClick={() => openOperator(operator.id)}>
                <span className="wish-rank">{String(index + 1).padStart(2, '0')}</span>
                <img className="wish-skin-thumb" src={skin.avatar || operator.avatar} alt={`${operator.name} · ${skin.name}`} loading="lazy" decoding="async" />
                <span className="wish-identity">
                  <span className="wish-name-line"><strong>{operator.name}</strong><i>/</i><em>{skin.name}</em><ArrowUpRight size={13} /></span>
                  <small>{operator.profession} · {'★'.repeat(operator.rarity)}</small>
                </span>
              </button>
              <div className="wish-number">
                <div className="wish-number-top"><strong>{skin.wishCount}</strong><span>人想要</span></div>
                <div className="wish-meter"><i style={{ width: `${Math.max(4, (skin.wishCount / maxWish) * 100)}%` }} /></div>
              </div>
              <button className={`button wish-small ${wishedSkinIds.has(skin.id) ? 'wished' : ''}`} onClick={() => { void toggleWish(skin.id).catch(() => undefined) }}><Heart size={15} fill={wishedSkinIds.has(skin.id) ? 'currentColor' : 'none'} />{wishedSkinIds.has(skin.id) ? '已许愿' : '许愿'}</button>
            </div>
            <div className="wish-side">
              <button className="wish-side-action" onClick={() => setContactTarget({ skinId: skin.id, operatorName: operator.name, skinName: skin.name, mode: 'claim' })}><BadgeCheck size={13} />作者认领</button>
              <button className="wish-side-action" onClick={() => setContactTarget({ skinId: skin.id, operatorName: operator.name, skinName: skin.name, mode: 'commission' })}><Briefcase size={13} />接单</button>
            </div>
          </div>
        ))}
      </div> : <div className="page-empty"><HeartHandshake size={38} strokeWidth={1.2} /><h2>{search ? '没有找到匹配的许愿皮肤' : scope === 'mine' ? '你还没有待开源的许愿' : '当前没有待开源皮肤'}</h2><p>{scope === 'mine' && !search ? '去图鉴找到喜欢的皮肤，点击“为这款皮肤许愿”。开源后会在工单中心通知你。' : '换一个关键词，或查看其他许愿。'}</p>{scope === 'mine' && !search ? <Link to="/" className="button primary">去干员图鉴许愿<ArrowUpRight size={16} /></Link> : <button className="button secondary" onClick={() => { setSearch(''); setScope('all') }}>查看全部许愿</button>}</div>}
      {wishes.length > 100 && <p className="list-footnote">当前显示前 100 条，可搜索精确查找。</p>}
      {contactTarget && <WishContactDialog key={contactTarget.skinId + '-' + contactTarget.mode} target={contactTarget} onClose={() => setContactTarget(null)} />}
    </div>
  )
}