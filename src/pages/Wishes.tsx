import { useMemo, useState } from 'react'
import { Heart, ArrowUpRight, Search } from 'lucide-react'
import { useApp } from '@/context/AppContext'

export default function Wishes() {
  const { data, openOperator, wishedSkinIds, toggleWish } = useApp()
  const [search, setSearch] = useState('')
  const wishes = useMemo(() => [...(data?.operators || []), ...(data?.derivatives || [])].flatMap(op => op.skins.filter(skin => !skin.props.length).map(skin => ({ operator: op, skin }))).filter(item => !search || `${item.operator.name}${item.skin.name}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.skin.wishCount - a.skin.wishCount), [data, search])
  return (
    <div className="page-pad wishes-page">
      <section className="page-heading split-heading">
        <div><div className="section-code">WISH SIGNAL / 需求信号</div><h1>愿望，会成为下一份图纸<span>。</span></h1><p>没有开源项目的形态会出现在这里。人数不是承诺，却是创作者最真实的方向参考。</p></div>
        <div className="wish-total"><Heart size={24} /><strong>{data?.stats.wishes || 0}</strong><span>累计许愿信号</span></div>
      </section>
      <div className="wish-search filter-search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索干员或形态" aria-label="搜索许愿形态" /></div>
      <div className="wish-table">
        <div className="wish-table-head"><span>排名 / 干员</span><span>待开源形态</span><span>许愿人数</span><span>操作</span></div>
        {wishes.slice(0, 100).map(({ operator, skin }, index) => (
          <div className="wish-row" key={skin.id}>
            <button className="wish-operator" onClick={() => openOperator(operator.id)}><span className="wish-rank">{String(index + 1).padStart(2, '0')}</span><img src={operator.avatar} alt="" /><span><strong>{operator.name}</strong><small>{operator.profession} · {'★'.repeat(operator.rarity)}</small></span></button>
            <button className="wish-skin" onClick={() => openOperator(operator.id)}>{skin.name}<ArrowUpRight size={14} /></button>
            <div className="wish-number"><strong>{skin.wishCount}</strong><span>人想要</span><div><i style={{ width: `${Math.min(100, skin.wishCount)}%` }} /></div></div>
            <button className={`button wish-small ${wishedSkinIds.has(skin.id) ? 'wished' : ''}`} onClick={() => { void toggleWish(skin.id).catch(() => undefined) }}><Heart size={15} fill={wishedSkinIds.has(skin.id) ? 'currentColor' : 'none'} />{wishedSkinIds.has(skin.id) ? '已许愿' : '许愿'}</button>
          </div>
        ))}
      </div>
    </div>
  )
}
