import { useLayoutEffect, useRef } from 'react'

export function useMasonry<T>(items: T[]) {
  const gridRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const cards = Array.from(grid.children) as HTMLElement[]
    const resizeCard = (card: HTMLElement) => {
      const styles = getComputedStyle(grid)
      const rowHeight = Number.parseFloat(styles.gridAutoRows) || 8
      const rowGap = Number.parseFloat(styles.rowGap) || 0
      card.style.gridRowEnd = `span ${Math.ceil((card.scrollHeight + rowGap) / (rowHeight + rowGap))}`
    }
    const resizeAll = () => cards.forEach(resizeCard)
    const observer = new ResizeObserver(entries => entries.forEach(entry => resizeCard(entry.target as HTMLElement)))
    cards.forEach(card => observer.observe(card))
    resizeAll()
    grid.addEventListener('load', resizeAll, true)
    window.addEventListener('resize', resizeAll)
    return () => { observer.disconnect(); grid.removeEventListener('load', resizeAll, true); window.removeEventListener('resize', resizeAll) }
  }, [items])
  return gridRef
}
