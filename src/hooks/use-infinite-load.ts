import { useEffect, useRef } from 'react'

export function useInfiniteLoad(enabled: boolean, onLoad: () => void) {
  const targetRef = useRef<HTMLDivElement | null>(null)
  const callbackRef = useRef(onLoad)
  const lockRef = useRef(false)
  useEffect(() => { callbackRef.current = onLoad }, [onLoad])
  useEffect(() => {
    const node = targetRef.current
    if (!enabled || !node) return
    const observer = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting || lockRef.current) return
      lockRef.current = true
      callbackRef.current()
      window.setTimeout(() => { lockRef.current = false }, 420)
    }, { rootMargin: '520px 0px', threshold: 0.01 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [enabled])
  return targetRef
}