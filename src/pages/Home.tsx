import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Search, RotateCcw, ArrowDown, Box, Users, HeartHandshake, ChevronDown, SlidersHorizontal } from 'lucide-react'
import OperatorCard from '@/components/OperatorCard'
import { useApp } from '@/context/AppContext'
import { useInfiniteLoad } from '@/hooks/use-infinite-load'
import type { Operator } from '@/types'

const professions = ['先锋', '近卫', '重装', '狙击', '术师', '医疗', '辅助', '特种']
const rarityOptions = ['全部', '6', '5', '4', '3', '2', '1']
const statusOptions = [
  { value: 'all', label: '全部状态' },
  { value: 'open', label: '已开源' },
  { value: 'trial', label: '试打中' },
  { value: 'building', label: '制作中' },
  { value: 'planned', label: '规划中' },
]

function statusOf(operator: Operator) {
  if (operator.completion >= 100) return 'open'
  if (operator.completion >= 60) return 'trial'
  if (operator.completion > 0) return 'building'
  return 'planned'
}
function parseList(value: string | null) {
  return (value || '').split(',').map(item => item.trim()).filter(Boolean)
}

export default function Home() {
  const { data, loading, error, refresh, openOperator } = useApp()
  const [params, setParams] = useSearchParams()
  const [factionOpen, setFactionOpen] = useState(false)
  const [factionSearch, setFactionSearch] = useState('')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const factionRef = useRef<HTMLDivElement>(null)
  const query = params.get('q') || ''
  const deferredSearch = useDeferredValue(query)
  const selectedProfessions = parseList(params.get('prof'))
  const selectedFactions = parseList(params.get('faction'))
  const rarity = params.get('rarity') || '全部'
  const status = params.get('status') || 'all'
  const sort = params.get('sort') || 'release'
  const archiveSort = sort || 'release'
  const limit = Math.max(60, Number(params.get('limit')) || 60)

  useEffect(() => {
    if (!factionOpen) return
    const listener = (event: MouseEvent) => {
      if (factionRef.current && !factionRef.current.contains(event.target as Node)) setFactionOpen(false)
    }
    document.addEventListener('mousedown', listener)
    return () => document.removeEventListener('mousedown', listener)
  }, [factionOpen])

  const update = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params)
    mutate(next)
    setParams(next, { replace: true })
  }
  const toggleProfession = (value: string) => update(next => {
    const list = parseList(next.get('prof'))
    const result = list.includes(value) ? list.filter(item => item !== value) : [...list, value]
    if (result.length) next.set('prof', result.join(','))
    else next.delete('prof')
  })
  const toggleFaction = (value: string) => update(next => {
    const list = parseList(next.get('faction'))
    const result = list.includes(value) ? list.filter(item => item !== value) : [...list, value]
    if (result.length) next.set('faction', result.join(','))
    else next.delete('faction')
  })
  const setSingle = (key: string, value: string, fallback: string) => update(next => {
    if (!value || value === fallback) next.delete(key)
    else next.set(key, value)
  })
  const reset = () => { setFactionOpen(false); setFactionSearch(''); setParams(new URLSearchParams(), { replace: true }) }
  const loadMore = useCallback(() => { const next = new URLSearchParams(params); next.set('limit', String(limit + 60)); setParams(next, { replace: true }) }, [params, limit, setParams])
  const activeCount = selectedProfessions.length + selectedFactions.length + (rarity !== '全部' ? 1 : 0) + (status !== 'all' ? 1 : 0)

  const factionCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const operator of data?.operators || []) counts.set(operator.faction, (counts.get(operator.faction) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [data])
  const factions = factionCounts.map(([name]) => name)
  const quickFactions = factionCounts.slice(0, 8).map(([name]) => name)
  const visibleFactions = factions.filter(name => !factionSearch || name.includes(factionSearch.trim()))

  const filtered = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    return (data?.operators || []).filter(op => {
      if (term && !`${op.name} ${op.nameEn} ${op.subProfession}`.toLowerCase().includes(term)) return false
      if (selectedProfessions.length && !selectedProfessions.includes(op.profession)) return false
      if (selectedFactions.length && !selectedFactions.includes(op.faction)) return false
      if (rarity !== '全部' && op.rarity !== Number(rarity)) return false
      if (status !== 'all' && statusOf(op) !== status) return false
      return true
    }).sort((a, b) => {
      if (archiveSort === 'completion') return b.completion - a.completion || b.projectCount - a.projectCount
      if (archiveSort === 'rarity') return b.rarity - a.rarity || b.projectCount - a.projectCount
      if (archiveSort === 'name') return a.name.localeCompare(b.name, 'zh-CN')
      if (archiveSort === 'wishes') return b.wishCount - a.wishCount
      if (archiveSort === 'projects') return b.projectCount - a.projectCount || b.completion - a.completion
      if (archiveSort === 'release') return (b.releaseDate || '').localeCompare(a.releaseDate || '') || a.id.localeCompare(b.id, 'en', { numeric: true })
      return a.id.localeCompare(b.id, 'en', { numeric: true })
    })
  }, [data, deferredSearch, selectedProfessions, selectedFactions, rarity, status, archiveSort])
  const loadSentinel = useInfiniteLoad(limit < filtered.length, loadMore)

  return (
    <div className="archive-page page-pad">
      <section className="archive-intro">
        <div>
          <div className="section-code"><span>BABEL ARCHIVE</span> / 001—{data?.stats.operators || '---'}</div>
          <h1>信息洪流跨越无边星海<br />现实于此交汇</h1>
          <p>虚拟走向现实的路蜿蜒向远方，先驱者们留下足迹，愿后来者们携手，拾级而上</p>
        </div>
        <div className="archive-stats">
          <div><Box size={17} /><strong>{data?.stats.projects || 0}</strong><span>份开源图纸</span></div>
          <div><Users size={17} /><strong>{data?.stats.creators || 0}</strong><span>位创作者</span></div>
          <div><HeartHandshake size={17} /><strong>{data?.stats.wishes || 0}</strong><span>款皮肤许愿</span></div>
        </div>
      </section>

      <div className="mobile-filter-bar">
        <button className="mobile-filter-button" onClick={() => setMobileFiltersOpen(true)} aria-expanded={mobileFiltersOpen} aria-controls="archive-filters"><SlidersHorizontal size={15} />筛选{activeCount > 0 && <b>{activeCount}</b>}</button>
        <span>{activeCount ? `已选 ${activeCount} 项` : '全部干员'}</span>
      </div>
      {mobileFiltersOpen && <button className="mobile-filter-backdrop" aria-label="关闭筛选" onClick={() => setMobileFiltersOpen(false)} />}
      <section id="archive-filters" className={`filter-deck ${mobileFiltersOpen ? 'mobile-open' : ''}`} aria-label="干员筛选">
        <div className="mobile-filter-sheet-head"><b>筛选干员</b><button onClick={() => setMobileFiltersOpen(false)}>完成</button></div>
        <div className="filter-block">
          <span className="filter-block-label">职业 <small>CLASS</small></span>
          <div className="filter-chips">
            <button className={`filter-chip ${!selectedProfessions.length ? 'active' : ''}`} onClick={() => update(next => next.delete('prof'))}>全部</button>
            {professions.map(item => <button key={item} className={`filter-chip ${selectedProfessions.includes(item) ? 'active' : ''}`} aria-pressed={selectedProfessions.includes(item)} onClick={() => toggleProfession(item)}>{item}</button>)}
          </div>
        </div>
        <div className="filter-block filter-block-inline">
          <div>
            <span className="filter-block-label">星级 <small>RARITY</small></span>
            <div className="filter-chips">
              {rarityOptions.map(item => <button key={item} className={`filter-chip ${rarity === item ? 'active' : ''}`} onClick={() => setSingle('rarity', item, '全部')}>{item === '全部' ? '全部' : `${item}★`}</button>)}
            </div>
          </div>
          <div>
            <span className="filter-block-label">开源状态 <small>STATUS</small></span>
            <div className="filter-chips">
              {statusOptions.map(item => <button key={item.value} className={`filter-chip ${status === item.value ? 'active' : ''}`} onClick={() => setSingle('status', item.value, 'all')}>{item.label.replace('全部状态', '全部')}</button>)}
            </div>
          </div>
        </div>
        <div className="filter-block faction-block" ref={factionRef}>
          <span className="filter-block-label">阵营 <small>FACTION</small></span>
          <div className="filter-chips">
            <button className={`filter-chip ${!selectedFactions.length ? 'active' : ''}`} onClick={() => update(next => next.delete('faction'))}>全部阵营</button>
            {quickFactions.map(item => <button key={item} className={`filter-chip ${selectedFactions.includes(item) ? 'active' : ''}`} aria-pressed={selectedFactions.includes(item)} onClick={() => toggleFaction(item)}>{item}</button>)}
            <button className={`filter-chip more ${factionOpen ? 'active' : ''}`} onClick={() => setFactionOpen(open => !open)} aria-expanded={factionOpen}>更多阵营 <ChevronDown size={13} /></button>
          </div>
          {factionOpen && (
            <div className="filter-popover" role="dialog" aria-label="选择阵营">
              <div className="filter-popover-search"><Search size={15} /><input value={factionSearch} onChange={event => setFactionSearch(event.target.value)} placeholder="搜索阵营" aria-label="搜索阵营" /></div>
              <div className="filter-popover-chips">
                {visibleFactions.map(item => <button key={item} className={`filter-chip ${selectedFactions.includes(item) ? 'active' : ''}`} aria-pressed={selectedFactions.includes(item)} onClick={() => toggleFaction(item)}>{item}<small>{factionCounts.find(([name]) => name === item)?.[1]}</small></button>)}
              </div>
            </div>
          )}
        </div>
        <div className="mobile-filter-reset"><button className="reset-button" onClick={reset}><RotateCcw size={14} />重置全部筛选</button></div>
      </section>

      <div className="archive-toolbar">
        <div><i className="legend-open" /> 已开源 <i className="legend-trial" /> 试打中 <i className="legend-build" /> 制作中 <i className="legend-plan" /> 规划中</div>
        <div className="toolbar-actions"><span>匹配 {filtered.length} 名干员</span><label>排序<select value={archiveSort} onChange={event => setSingle('sort', event.target.value, 'release')}><option value="release">按实装日期</option><option value="projects">开源图纸数</option><option value="completion">皮肤完成度</option><option value="wishes">许愿人数</option><option value="rarity">星级</option><option value="name">名称</option></select></label><button className="reset-button" onClick={reset}><RotateCcw size={14} /> 重置</button></div>
      </div>

      {loading ? <div className="operator-grid">{Array.from({ length: 18 }, (_, i) => <div className="operator-skeleton" key={i} />)}</div> : error ? (
        <div className="page-empty"><h2>档案连接中断</h2><p>{error}</p><button className="button primary" onClick={refresh}>重新连接</button></div>
      ) : filtered.length ? (
        <>
          <div className="operator-grid">{filtered.slice(0, limit).map((op, index) => <OperatorCard key={op.id} operator={op} index={index} onClick={() => openOperator(op.id)} />)}</div>
          <div className="load-sentinel" ref={loadSentinel} aria-hidden="true" />
          <div className="load-more"><span>已显示 {Math.min(limit, filtered.length)} / {filtered.length}</span>{limit < filtered.length && <button className="button secondary" onClick={loadMore}>加载更多干员<ArrowDown size={16} /></button>}</div>
        </>
      ) : <div className="page-empty"><Search size={32} /><h2>没有匹配的干员</h2><p>试着减少筛选条件，或在顶部搜索栏换一个关键词。</p><button className="button secondary" onClick={reset}>清空筛选</button></div>}
    </div>
  )
}