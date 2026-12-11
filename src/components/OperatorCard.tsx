import type { CSSProperties } from 'react'
import { Heart } from 'lucide-react'
import type { Operator } from '@/types'

type CardStatus = 'open' | 'trial' | 'building' | 'planned'

const statusText: Record<CardStatus, string> = { open: '已开源', trial: '试打中', building: '制作中', planned: '规划中' }

function statusOf(operator: Operator): CardStatus {
  if (operator.completion >= 100) return 'open'
  if (operator.completion >= 60) return 'trial'
  if (operator.completion > 0) return 'building'
  return 'planned'
}

const brightness: Record<CardStatus, number> = { open: 1, trial: .9, building: .76, planned: .58 }

export default function OperatorCard({ operator, onClick, index }: { operator: Operator; onClick: () => void; index: number }) {
  const status = statusOf(operator)
  const style = {
    '--bri': String(brightness[status]),
    '--completion': `${operator.completion}%`,
  } as CSSProperties
  const statusLabel = statusText[status]
  return (
    <button
      className={`operator-card ${operator.completion === 100 ? 'complete' : ''}`}
      style={style}
      onClick={onClick}
      aria-label={`${operator.name}，${statusLabel}，${operator.projectCount} 个开源项目，完成度 ${operator.completion}%`}
    >
      <div className="card-meta">
        <span className="node-label">NODE {String(index + 1).padStart(3, '0')}</span>
        <span className="dot" />
        <b>{operator.nameEn || 'ARCHIVE'}</b>
        <span className="status-chip" data-status={status}><i />{statusLabel}</span>
      </div>
      <div className="operator-image">
        <img src={operator.avatar} alt={`${operator.name}头像`} loading={index < 18 ? 'eager' : 'lazy'} decoding="async" />
        <span className="card-grain" aria-hidden="true" />
        <span className="scan-line" aria-hidden="true" />
      </div>
      <div className="operator-info">
        <strong>{operator.name}</strong>
        <span>{operator.profession} · {operator.subProfession} / {operator.faction}</span>
        <div className="operator-progress"><i /></div>
        <div className="operator-count">
          {operator.projectCount ? <><b>{operator.projectCount}</b><span>份图纸 · {operator.completion}%</span></> : <><Heart size={11} /><span>{operator.wishCount ? `${operator.wishCount} 人许愿` : '等待首个图纸'}</span></>}
        </div>
      </div>
    </button>
  )
}