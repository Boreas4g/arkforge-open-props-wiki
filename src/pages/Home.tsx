import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Search, RotateCcw, SlidersHorizontal, ArrowDown, Box, Users, HeartHandshake } from 'lucide-react'
import OperatorCard from '@/components/OperatorCard'
import { useApp } from '@/context/AppContext'

const professions = ['先锋', '近卫', '重装', '狙击', '术师', '医疗', '辅助', '特种']

export default function Home() {
  const { data, loading, error, refresh, openOperator } = useApp()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [profession, setProfession] = useState('全部')
  const [rarity, setRarity] = useState('全部')
  const [faction, setFaction] = useState('全部')
  const [availability, setAvailability] = useState('all')
  const [sort, setSort] = useState('projects')
  const [visible, setVisible] = useState(60)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName)) {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
  useEffect(() => setVisible(60), [deferredSearch, profession, rarity, faction, availability, sort])

  const factions = useMemo(() => Array.from(new Set(data?.operators.map(op => op.faction) || [])).sort((a, b) => a.localeCompare(b, 'zh-CN')), [data])
  const filtered = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    return (data?.operators || []).filter(op => {
      if (term && !`${op.name} ${op.nameEn} ${op.subProfession}`.toLowerCase().includes(term)) return false
      if (profession !== '全部' && op.profession !== profession) return false
      if (rarity !== '全部' && op.rarity !== Number(rarity)) return false
      if (faction !== '全部' && op.faction !== faction) return false
      if (availability === 'open' && !op.projectCount) return false
      if (availability === 'partial' && (op.completion === 0 || op.completion === 100)) return false
      if (availability === 'complete' && op.completion !== 100) return false
      if (availability === 'wish' && !op.wishCount) return false
      return true
    }).sort((a, b) => {
      if (sort === 'completion') return b.completion - a.completion || b.projectCount - a.projectCount
      if (sort === 'rarity') return b.rarity - a.rarity || b.projectCount - a.projectCount
      if (sort === 'name') return a.name.localeCompare(b.name, 'zh-CN')
      if (sort === 'wishes') return b.wishCount - a.wishCount
      return b.projectCount - a.projectCount || b.completion - a.completion
    })
  }, [data, deferredSearch, profession, rarity, faction, availability, sort])

  const reset = () => { setSearch(''); setProfession('全部'); setRarity('全部'); setFaction('全部'); setAvailability('all'); setSort('projects') }

  return (
    <div className="archive-page page-pad">
      <section className="archive-intro">
        <div>
          <div className="section-code"><span>OPERATOR ARCHIVE</span> / 001—{data?.stats.operators || '---'}</div>
          <h1>把每一件道具图纸，开源成通往塔的砖<span>。</span></h1>
          <p>为每一位博士连接干员形态与 Cosplay 道具图纸。<br />找到它、下载它，也让下一位创作者站在你的肩膀上。</p>
        </div>
        <div className="archive-stats">
          <div><Box size={17} /><strong>{data?.stats.projects || 0}</strong><span>开源道具</span></div>
          <div><Users size={17} /><strong>{data?.stats.creators || 0}</strong><span>入驻创作者</span></div>
          <div><HeartHandshake size={17} /><strong>{data?.stats.wishes || 0}</strong><span>形态许愿</span></div>
        </div>
      </section>

      <section className="filter-deck" aria-label="干员筛选">
        <div className="filter-search"><Search size={18} /><input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索干员名称、英文代号或分支" aria-label="搜索干员" /><kbd>/</kbd></div>
        <div className="filter-row">
          <span className="filter-label"><SlidersHorizontal size={15} /> FILTER</span>
          <label>职业<select value={profession} onChange={e => setProfession(e.target.value)}><option>全部</option>{professions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>星级<select value={rarity} onChange={e => setRarity(e.target.value)}><option>全部</option>{[6, 5, 4, 3, 2, 1].map(item => <option key={item} value={item}>{'★'.repeat(item)}</option>)}</select></label>
          <label>阵营<select value={faction} onChange={e => setFaction(e.target.value)}><option>全部</option>{factions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>开源状态<select value={availability} onChange={e => setAvailability(e.target.value)}><option value="all">全部状态</option><option value="open">已有开源</option><option value="partial">部分形态开源</option><option value="complete">全部形态开源</option><option value="wish">有人许愿</option></select></label>
          <button className="reset-button" onClick={reset}><RotateCcw size={14} /> 重置</button>
        </div>
      </section>

      <div className="archive-toolbar">
        <div><i className="legend-full" /> 全形态开源 <i className="legend-part" /> 部分开源 <i className="legend-empty" /> 等待开源</div>
        <div><span>匹配 {filtered.length} 名干员</span><label>排序<select value={sort} onChange={e => setSort(e.target.value)}><option value="projects">开源项目数</option><option value="completion">形态完成度</option><option value="wishes">许愿人数</option><option value="rarity">星级</option><option value="name">名称</option></select></label></div>
      </div>

      {loading ? <div className="operator-grid">{Array.from({ length: 18 }, (_, i) => <div className="operator-skeleton" key={i} />)}</div> : error ? (
        <div className="page-empty"><h2>档案连接中断</h2><p>{error}</p><button className="button primary" onClick={refresh}>重新连接</button></div>
      ) : filtered.length ? (
        <>
          <div className="operator-grid">{filtered.slice(0, visible).map((op, index) => <OperatorCard key={op.id} operator={op} index={index} onClick={() => openOperator(op.id)} />)}</div>
          <div className="load-more"><span>已显示 {Math.min(visible, filtered.length)} / {filtered.length}</span>{visible < filtered.length && <button className="button secondary" onClick={() => setVisible(value => value + 60)}>加载更多干员<ArrowDown size={16} /></button>}</div>
        </>
      ) : <div className="page-empty"><Search size={32} /><h2>没有匹配的干员</h2><p>试着减少筛选条件，或搜索其他名称。</p><button className="button secondary" onClick={reset}>清空筛选</button></div>}
    </div>
  )
}
