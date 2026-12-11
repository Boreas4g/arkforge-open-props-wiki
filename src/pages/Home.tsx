import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Search, RotateCcw, SlidersHorizontal, ArrowDown, Box, Users, HeartHandshake } from 'lucide-react'
import OperatorCard from '@/components/OperatorCard'
import { useApp } from '@/context/AppContext'
import type { Operator } from '@/types'

const professions = ['先锋', '近卫', '重装', '狙击', '术师', '医疗', '辅助', '特种']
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

export default function Home() {
  const { data, loading, error, refresh, openOperator } = useApp()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(() => params.get('q') || '')
  const deferredSearch = useDeferredValue(search)
  const [profession, setProfession] = useState(() => params.get('prof') || '全部')
  const [rarity, setRarity] = useState(() => params.get('rarity') || '全部')
  const [faction, setFaction] = useState(() => params.get('faction') || '全部')
  const [status, setStatus] = useState(() => params.get('status') || 'all')
  const [sort, setSort] = useState(() => params.get('sort') || 'archive')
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

  const updateParams = (next: Record<string, string>, fallback: Record<string, string>) => {
    const query = new URLSearchParams(params)
    Object.entries(next).forEach(([key, value]) => { if (!value || value === fallback[key]) query.delete(key); else query.set(key, value) })
    setParams(query, { replace: true })
  }
  const onSearch = (value: string) => { setSearch(value); setVisible(60); updateParams({ q: value }, { q: '' }) }
  const onProfession = (value: string) => { setProfession(value); setVisible(60); updateParams({ prof: value }, { prof: '全部' }) }
  const onRarity = (value: string) => { setRarity(value); setVisible(60); updateParams({ rarity: value }, { rarity: '全部' }) }
  const onFaction = (value: string) => { setFaction(value); setVisible(60); updateParams({ faction: value }, { faction: '全部' }) }
  const onStatus = (value: string) => { setStatus(value); setVisible(60); updateParams({ status: value }, { status: 'all' }) }
  const onSort = (value: string) => { setSort(value); setVisible(60); updateParams({ sort: value }, { sort: 'archive' }) }

  const factions = useMemo(() => Array.from(new Set(data?.operators.map(op => op.faction) || [])).sort((a, b) => a.localeCompare(b, 'zh-CN')), [data])
  const filtered = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    return (data?.operators || []).filter(op => {
      if (term && !`${op.name} ${op.nameEn} ${op.subProfession}`.toLowerCase().includes(term)) return false
      if (profession !== '全部' && op.profession !== profession) return false
      if (rarity !== '全部' && op.rarity !== Number(rarity)) return false
      if (faction !== '全部' && op.faction !== faction) return false
      if (status !== 'all' && statusOf(op) !== status) return false
      return true
    }).sort((a, b) => {
      if (sort === 'completion') return b.completion - a.completion || b.projectCount - a.projectCount
      if (sort === 'rarity') return b.rarity - a.rarity || b.projectCount - a.projectCount
      if (sort === 'name') return a.name.localeCompare(b.name, 'zh-CN')
      if (sort === 'wishes') return b.wishCount - a.wishCount
      if (sort === 'projects') return b.projectCount - a.projectCount || b.completion - a.completion
      return a.id.localeCompare(b.id, 'en', { numeric: true })
    })
  }, [data, deferredSearch, profession, rarity, faction, status, sort])

  const reset = () => {
    setSearch(''); setProfession('全部'); setRarity('全部'); setFaction('全部'); setStatus('all'); setSort('archive'); setParams({}, { replace: true })
  }

  return (
    <div className="archive-page page-pad">
      <section className="archive-intro">
        <div>
          <div className="section-code"><span>BABEL ARCHIVE</span> / 001—{data?.stats.operators || '---'} · 全部档案同等陈列</div>
          <h1>把每一件道具图纸，<br />接入泰拉的公共档案网络<span>。</span></h1>
          <p>为每一位博士连接干员形态与 Cosplay 道具图纸。档案馆不推荐任何一位干员：所有档案同尺寸、同光照、同一套索引；差异只来自进度与图纸本身。</p>
        </div>
        <div className="archive-stats">
          <div><Box size={17} /><strong>{data?.stats.projects || 0}</strong><span>份开源图纸</span></div>
          <div><Users size={17} /><strong>{data?.stats.creators || 0}</strong><span>位创作者</span></div>
          <div><HeartHandshake size={17} /><strong>{data?.stats.wishes || 0}</strong><span>个形态许愿</span></div>
        </div>
      </section>

      <section className="filter-deck" aria-label="干员筛选">
        <div className="filter-search"><Search size={18} /><input ref={searchRef} value={search} onChange={e => onSearch(e.target.value)} placeholder="搜索干员名称、英文代号或分支" aria-label="搜索干员" /><kbd>/</kbd></div>
        <div className="filter-row">
          <span className="filter-label"><SlidersHorizontal size={15} /> FILTER</span>
          <label>职业<select value={profession} onChange={e => onProfession(e.target.value)}><option>全部</option>{professions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>星级<select value={rarity} onChange={e => onRarity(e.target.value)}><option>全部</option>{[6, 5, 4, 3, 2, 1].map(item => <option key={item} value={item}>{'★'.repeat(item)}</option>)}</select></label>
          <label>阵营<select value={faction} onChange={e => onFaction(e.target.value)}><option>全部</option>{factions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>开源状态<select value={status} onChange={e => onStatus(e.target.value)}>{statusOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <button className="reset-button" onClick={reset}><RotateCcw size={14} /> 重置</button>
        </div>
      </section>

      <div className="archive-toolbar">
        <div><i className="legend-open" /> 已开源 <i className="legend-trial" /> 试打中 <i className="legend-build" /> 制作中 <i className="legend-plan" /> 规划中</div>
        <div><span>匹配 {filtered.length} 名干员</span><label>排序<select value={sort} onChange={e => onSort(e.target.value)}><option value="archive">按档案编号</option><option value="projects">开源图纸数</option><option value="completion">形态完成度</option><option value="wishes">许愿人数</option><option value="rarity">星级</option><option value="name">名称</option></select></label></div>
      </div>

      {loading ? <div className="operator-grid">{Array.from({ length: 18 }, (_, i) => <div className="operator-skeleton" key={i} />)}</div> : error ? (
        <div className="page-empty"><h2>档案连接中断</h2><p>{error}</p><button className="button primary" onClick={refresh}>重新连接</button></div>
      ) : filtered.length ? (
        <>
          <div className="operator-grid">{filtered.slice(0, visible).map((op, index) => <OperatorCard key={op.id} operator={op} index={index} onClick={() => openOperator(op.id)} />)}</div>
          <div className="load-more"><span>已显示 {Math.min(visible, filtered.length)} / {filtered.length} · 无推荐位，按所选排序陈列</span>{visible < filtered.length && <button className="button secondary" onClick={() => setVisible(value => value + 60)}>加载更多干员<ArrowDown size={16} /></button>}</div>
        </>
      ) : <div className="page-empty"><Search size={32} /><h2>没有匹配的干员</h2><p>试着减少筛选条件，或搜索其他名称。</p><button className="button secondary" onClick={reset}>清空筛选</button></div>}
    </div>
  )
}