import type { CSSProperties } from 'react'
import { Heart } from 'lucide-react'
import type { Operator } from '@/types'

export default function OperatorCard({ operator, onClick, index }: { operator: Operator; onClick: () => void; index: number }) {
  const style = {
    '--brightness': String(0.32 + operator.completion * 0.0068),
    '--saturation': String(0.45 + operator.completion * 0.0055),
    '--completion': `${operator.completion}%`,
  } as CSSProperties
  return (
    <button className={`operator-card ${operator.completion === 100 ? 'complete' : ''}`} style={style} onClick={onClick} aria-label={`${operator.name}，${operator.projectCount} 个开源项目，完成度 ${operator.completion}%`}>
      <svg className="tile-frame" viewBox="0 0 200 250" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="1" width="198" height="248" pathLength="100" /></svg>
      <div className="operator-image">
        <img src={operator.avatar} alt={`${operator.name}头像`} loading={index < 24 ? 'eager' : 'lazy'} />
        <span className="operator-rank">{String(index + 1).padStart(3, '0')}</span>
        <span className="operator-stars">{'★'.repeat(operator.rarity)}</span>
        <div className="scan-line" />
      </div>
      <div className="operator-info">
        <strong>{operator.name}</strong>
        <span>{operator.profession} · {operator.faction}</span>
        <div className="operator-progress"><i /></div>
        <div className="operator-count">
          {operator.projectCount ? <><b>{operator.projectCount}</b><span>开源项目 / {operator.completion}%</span></> : <><Heart size={11} /><span>{operator.wishCount ? `${operator.wishCount} 人许愿` : '等待首个项目'}</span></>}
        </div>
      </div>
    </button>
  )
}
