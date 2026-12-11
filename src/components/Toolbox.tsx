import { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardList, Info, Plus, Ruler, Trash2, X } from 'lucide-react'
import { bomTotal, computeScale, type BomRow, type ScaleInput } from '@/lib/tools'

const defaultScale: ScaleInput = { refHeight: 170, coserHeight: 165, originalLength: 1200, maxSegment: 250 }
const defaultBom: BomRow[] = [
  { id: 1, name: 'PLA 耗材', qty: 2, unitPrice: 89 },
  { id: 2, name: '碳纤维管 8mm', qty: 1, unitPrice: 36 },
  { id: 3, name: '磁铁 6×3mm', qty: 8, unitPrice: 1.2 },
]

function readScale(): ScaleInput {
  try {
    const raw = localStorage.getItem('babelhub.scale')
    if (raw) return { ...defaultScale, ...JSON.parse(raw) as Partial<ScaleInput> }
  } catch { /* ignore */ }
  return defaultScale
}

function readBom(): BomRow[] {
  try {
    const raw = localStorage.getItem('babelhub.bom')
    if (raw) return JSON.parse(raw) as BomRow[]
  } catch { /* ignore */ }
  return defaultBom
}

export default function Toolbox({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'scale' | 'bom'>('scale')
  const [scale, setScale] = useState<ScaleInput>(readScale)
  const [bom, setBom] = useState<BomRow[]>(readBom)
  const dockRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const node = dockRef.current
    if (!node) return
    if (open) node.removeAttribute('inert')
    else node.setAttribute('inert', '')
  }, [open])

  useEffect(() => { try { localStorage.setItem('babelhub.scale', JSON.stringify(scale)) } catch { /* ignore */ } }, [scale])
  useEffect(() => { try { localStorage.setItem('babelhub.bom', JSON.stringify(bom)) } catch { /* ignore */ } }, [bom])
  useEffect(() => {
    if (!open) return
    const listener = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [open, onClose])

  const result = useMemo(() => computeScale(scale), [scale])
  const total = useMemo(() => bomTotal(bom), [bom])
  const setField = (key: keyof ScaleInput, value: string) => setScale(current => ({ ...current, [key]: Number(value) || 0 }))

  return (
    <aside ref={dockRef} className={`toolbox-dock ${open ? 'open' : ''}`} aria-label="工坊工具箱" aria-hidden={!open}>
      <div className="toolbox-head">
        <div><h3>工坊工具箱</h3><p>GLOBAL TOOLBOX · T 键开关</p></div>
        <button className="toolbox-close" onClick={onClose} aria-label="收起工具箱"><X size={17} /></button>
      </div>
      <div className="toolbox-body">
        <div className="toolbox-tabs" role="tablist" aria-label="工具箱栏目">
          <button role="tab" aria-selected={tab === 'scale'} className={tab === 'scale' ? 'active' : ''} onClick={() => setTab('scale')}><Ruler size={14} />长度比例换算</button>
          <button role="tab" aria-selected={tab === 'bom'} className={tab === 'bom' ? 'active' : ''} onClick={() => setTab('bom')}><ClipboardList size={14} />材料清单 BOM</button>
        </div>
        {tab === 'scale' ? (
          <>
            <div className="toolbox-grid">
              <label className="toolbox-field"><span>参考身高 <em>cm</em></span><input type="number" value={scale.refHeight} onChange={e => setField('refHeight', e.target.value)} /></label>
              <label className="toolbox-field"><span>Coser 身高 <em>cm</em></span><input type="number" value={scale.coserHeight} onChange={e => setField('coserHeight', e.target.value)} /></label>
              <label className="toolbox-field"><span>原道具长度 <em>mm</em></span><input type="number" value={scale.originalLength} onChange={e => setField('originalLength', e.target.value)} /></label>
              <label className="toolbox-field"><span>最长分段 <em>mm</em></span><input type="number" value={scale.maxSegment} onChange={e => setField('maxSegment', e.target.value)} /></label>
            </div>
            <div className="toolbox-result">
              <div className="hero"><span>缩放百分比</span><b>{result.percent}<i>%</i></b></div>
              <div className="toolbox-metrics">
                <div><span>目标总长</span><b>{result.targetLength} mm</b></div>
                <div><span>含余量</span><b>{result.paddedLength} mm</b></div>
                <div><span>最少分段</span><b>{result.segments} 段</b></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 14px', marginTop: 10 }}>
                {result.segmentLengths.map((length, index) => (
                  <div key={index} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontFamily: 'var(--font-mono)', fontSize: 9, color: '#66757f' }}>
                    <span>SEG {String(index + 1).padStart(2, '0')}</span><b style={{ color: '#aebac6' }}>{length.toFixed(1)}</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="toolbox-hint"><Info size={12} style={{ verticalAlign: -2, marginRight: 4 }} />纯本地计算，不上传数据；结果会记住上次输入。工具箱可常驻在任意页面，不遮挡主操作区。</div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {bom.map(row => (
                <div key={row.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 52px 64px 28px', gap: 6, alignItems: 'center' }}>
                  <input className="toolbox-field" style={{ minWidth: 0 }} value={row.name} aria-label="材料名称" onChange={e => setBom(rows => rows.map(item => item.id === row.id ? { ...item, name: e.target.value } : item))} />
                  <input className="toolbox-field" type="number" min="0" value={row.qty} aria-label="数量" onChange={e => setBom(rows => rows.map(item => item.id === row.id ? { ...item, qty: Number(e.target.value) || 0 } : item))} />
                  <input className="toolbox-field" type="number" min="0" value={row.unitPrice} aria-label="单价" onChange={e => setBom(rows => rows.map(item => item.id === row.id ? { ...item, unitPrice: Number(e.target.value) || 0 } : item))} />
                  <button className="toolbox-close" style={{ width: 28, height: 34 }} aria-label={`删除 ${row.name}`} onClick={() => setBom(rows => rows.filter(item => item.id !== row.id))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            <button className="button secondary small" style={{ marginTop: 8, width: '100%' }} onClick={() => setBom(rows => [...rows, { id: Date.now(), name: '新材料', qty: 1, unitPrice: 0 }])}><Plus size={14} />新增材料</button>
            <div className="toolbox-result">
              <div className="hero"><span>材料总价</span><b>¥{total.toFixed(2)}</b></div>
              <div className="toolbox-metrics"><div><span>条目</span><b>{bom.length} 项</b></div><div><span>总数量</span><b>{bom.reduce((sum, row) => sum + row.qty, 0)}</b></div><div><span>备注</span><b>预估</b></div></div>
            </div>
            <div className="toolbox-hint">BOM 仅做本地估算；实际材料价格、打印损耗与采购渠道请以你所在城市为准。</div>
          </>
        )}
      </div>
      <div className="toolbox-foot">BABEL FORGE / TOOLBOX · 可扩展插件位</div>
    </aside>
  )
}