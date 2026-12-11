import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Heart, ArrowUpRight, Search, HeartHandshake } from 'lucide-react'
import { useApp } from '@/context/AppContext'

export default function Wishes() {
  const { data, openOperator, wishedSkinIds, toggleWish } = useApp()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const wishes = useMemo(() => [...(data?.operators || []), ...(data?.derivatives || [])]
    .flatMap(operator => operator.skins.filter(skin => !skin.props.length).map(skin => ({ operator, skin })))
    .filter(item => (scope === 'all' || wishedSkinIds.has(item.skin.id)) && (!search || `${item.operator.name}${item.skin.name}`.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => b.skin.wishCount - a.skin.wishCount), [data, search, scope, wishedSkinIds])
  return (
    <div className="page-pad wishes-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">WISH SIGNAL / 需求信号</div><h1>愿望，会成为下一份图纸<span>。</span></h1><p>没有开源项目的形态会出现在这里。人数不是承诺，却是创作者最真实的方向参考。</p></div>
        <div className="wish-total"><Heart size={24} /><strong>{scope === 'mine' ? wishedSkinIds.size : data?.stats.wishes || 0}</strong><span>{scope === 'mine' ? '我的待开源许愿' : '累计许愿信号'}</span></div>
      </section>
      <div className="wish-controls">
        <div className="view-tabs" aria-label="许愿范围"><button aria-pressed={scope === 'all'} className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>全部许愿</button><button aria-pressed={scope === 'mine'} className={scope === 'mine' ? 'active' : ''} onClick={() => setScope('mine')}><Heart size={15} />我许愿的<span>{wishedSkinIds.size}</span></button></div>
        <div className="wish-search filter-search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索干员或形态" aria-label="搜索许愿形态" /></div>
      </div>
      {wishes.length ? <div className="wish-table">
        <div className="wish-table-head"><span>排名 / 干员</span><span>待开源形态</span><span>许愿人数</span><span>操作</span></div>
        {wishes.slice(0, 100).map(({ operator, skin }, index) => (
          <div className="wish-row" key={skin.id}>
            <button className="wish-operator" onClick={() => openOperator(operator.id)}><span className="wish-rank">{String(index + 1).padStart(2, '0')}</span><span className="wish-skin-thumb" role="img" aria-label={`${operator.name} · ${skin.name}`} style={{ backgroundImage: `url("${skin.image || operator.avatar}")` }} /><span><strong>{operator.name}</strong><small>{operator.profession} · {'★'.repeat(operator.rarity)}</small></span></button>
            <button className="wish-skin" onClick={() => openOperator(operator.id)}>{skin.name}<ArrowUpRight size={14} /></button>
            <div className="wish-number"><strong>{skin.wishCount}</strong><span>人想要</span><div><i style={{ width: `${Math.min(100, skin.wishCount)}%` }} /></div></div>
            <button className={`button wish-small ${wishedSkinIds.has(skin.id) ? 'wished' : ''}`} onClick={() => { void toggleWish(skin.id).catch(() => undefined) }}><Heart size={15} fill={wishedSkinIds.has(skin.id) ? 'currentColor' : 'none'} />{wishedSkinIds.has(skin.id) ? '已许愿' : '许愿'}</button>
          </div>
        ))}
      </div> : <div className="page-empty"><HeartHandshake size={38} strokeWidth={1.2} /><h2>{search ? '没有找到匹配的许愿形态' : scope === 'mine' ? '你还没有待开源的许愿' : '当前没有待开源形态'}</h2><p>{scope === 'mine' && !search ? '去图鉴找到喜欢的形态，点击“为这个形态许愿”。开源后会在工单中心通知你。' : '换一个关键词，或查看其他许愿。'}</p>{scope === 'mine' && !search ? <Link to="/" className="button primary">去干员图鉴许愿<ArrowUpRight size={16} /></Link> : <button className="button secondary" onClick={() => { setSearch(''); setScope('all') }}>查看全部许愿</button>}</div>}
      {wishes.length > 100 && <p className="list-footnote">当前显示前 100 条，可搜索精确查找。</p>}
    </div>
  )
}