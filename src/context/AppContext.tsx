import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api, json } from '@/lib/api'
import type { BootstrapData, Creator, Operator, User } from '@/types'

interface AppContextValue {
  data: BootstrapData | null
  user: User | null
  loading: boolean
  error: string
  authOpen: boolean
  selectedOperator: Operator | null
  selectedCreator: Creator | null
  wishedSkinIds: Set<string>
  unreadCount: number
  refreshInbox: () => Promise<void>
  setAuthOpen: (open: boolean) => void
  setUser: (user: User | null) => void
  openOperator: (id: string) => void
  closeOperator: () => void
  openCreator: (id: number) => void
  closeCreator: () => void
  refresh: () => Promise<void>
  toggleWish: (skinId: string) => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BootstrapData | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [operatorId, setOperatorId] = useState<string | null>(null)
  const [creatorId, setCreatorId] = useState<number | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const navigate = useNavigate()

  const refreshInbox = useCallback(async () => {
    try {
      const result = await api<{ unreadCount: number }>('/notifications')
      setUnreadCount(result.unreadCount)
    } catch { setUnreadCount(0) }
  }, [])

  const refresh = useCallback(async () => {
    try {
      setError('')
      const next = await api<BootstrapData>('/bootstrap')
      setData(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : '数据加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    api<User | null>('/auth/me').then(setUser).catch(() => setUser(null))
  }, [refresh])
  useEffect(() => { refreshInbox() }, [refreshInbox, user?.id, user?.activeRole])

  const toggleWish = useCallback(async (skinId: string) => {
    if (!data) return
    const previous = data
    const already = data.wishedSkinIds.includes(skinId)
    const wishedSkinIds = already ? data.wishedSkinIds.filter(id => id !== skinId) : [...data.wishedSkinIds, skinId]
    const delta = already ? -1 : 1
    const updateOperators = (operators: Operator[]) => operators.map(op => ({
      ...op,
      wishCount: op.skins.some(skin => skin.id === skinId && !skin.props.length) ? Math.max(0, op.wishCount + delta) : op.wishCount,
      skins: op.skins.map(skin => skin.id === skinId ? { ...skin, wishCount: Math.max(0, skin.wishCount + delta) } : skin),
    }))
    setData({
      ...data,
      wishedSkinIds,
      stats: { ...data.stats, wishes: Math.max(0, data.stats.wishes + delta) },
      operators: updateOperators(data.operators),
      derivatives: updateOperators(data.derivatives),
    })
    try {
      await api(`/wishes/${encodeURIComponent(skinId)}`, { method: 'POST' })
      toast.success(already ? '已取消许愿' : '许愿成功，创作者会看到这份期待')
    } catch (err) {
      setData(previous)
      toast.error(err instanceof Error ? err.message : '许愿失败')
      throw err
    }
  }, [data])

  const value = useMemo<AppContextValue>(() => ({
    data, user, loading, error, authOpen, unreadCount, refreshInbox,
    selectedOperator: data?.operators.find(op => op.id === operatorId) || data?.derivatives.find(op => op.id === operatorId) || null,
    selectedCreator: data?.creators.find(creator => creator.id === creatorId) || null,
    wishedSkinIds: new Set(data?.wishedSkinIds || []),
    setAuthOpen, setUser,
    openOperator: setOperatorId,
    closeOperator: () => setOperatorId(null),
    openCreator: (id: number) => { setOperatorId(null); navigate('/creators/' + id) },
    closeCreator: () => setCreatorId(null),
    refresh, toggleWish,
  }), [data, user, loading, error, authOpen, unreadCount, operatorId, creatorId, refresh, toggleWish, refreshInbox, navigate])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used within AppProvider')
  return context
}

export async function loginRequest(payload: Record<string, unknown>) {
  return api<User>('/auth/login', json('POST', payload))
}

export async function logoutRequest() {
  return api<null>('/auth/logout', { method: 'POST' })
}