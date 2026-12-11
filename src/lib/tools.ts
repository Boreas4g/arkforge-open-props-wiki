export interface ScaleInput {
  refHeight: number
  coserHeight: number
  originalLength: number
  maxSegment: number
}

export interface ScaleResult {
  percent: number
  targetLength: number
  paddedLength: number
  segments: number
  segmentLengths: number[]
}

export function computeScale(input: ScaleInput): ScaleResult {
  const refHeight = Number.isFinite(input.refHeight) && input.refHeight > 0 ? input.refHeight : 170
  const coserHeight = Number.isFinite(input.coserHeight) && input.coserHeight > 0 ? input.coserHeight : refHeight
  const originalLength = Math.max(0, input.originalLength || 0)
  const maxSegment = Math.max(10, input.maxSegment || 250)
  const percent = (coserHeight / refHeight) * 100
  const targetLength = originalLength * (percent / 100)
  const paddedLength = targetLength * 1.01
  const segments = Math.max(1, Math.ceil(paddedLength / maxSegment))
  const base = paddedLength / segments
  const segmentLengths = Array.from({ length: segments }, (_, i) => (i === segments - 1 ? +(paddedLength - base * (segments - 1)).toFixed(1) : +base.toFixed(1)))
  return { percent: +percent.toFixed(2), targetLength: +targetLength.toFixed(1), paddedLength: +paddedLength.toFixed(1), segments, segmentLengths }
}

export interface BomRow {
  id: number
  name: string
  qty: number
  unitPrice: number
}

export function bomTotal(rows: BomRow[]): number {
  return rows.reduce((sum, row) => sum + Math.max(0, row.qty) * Math.max(0, row.unitPrice), 0)
}
