const VISITOR_KEY = 'arkforge_visitor_id'

function createVisitorId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  if (typeof crypto.getRandomValues === 'function') {
    return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('-')
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function visitorId() {
  let id = localStorage.getItem(VISITOR_KEY)
  if (!id) {
    id = `web-${createVisitorId()}`
    localStorage.setItem(VISITOR_KEY, id)
  }
  return id
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-visitor-id': visitorId(),
      ...options.headers,
    },
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(payload?.error?.message || `请求失败（${response.status}）`, response.status)
  return payload.data as T
}

export const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })
