// Knowledge Explorer — API client (proxied to FastAPI by Vite)

const TOKEN_KEY = 'ke_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T = any>(
  path: string,
  opts: { method?: string; body?: any; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.auth !== false) {
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(`/api${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  let data: any = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : JSON.stringify(data?.detail || {})
    throw new ApiError(res.status, detail || `HTTP ${res.status}`)
  }
  return data as T
}

export const api = {
  // auth
  register: (body: { email: string; password: string; name: string; lang: string }) =>
    request('/auth/register', { method: 'POST', body, auth: false }),
  login: (body: { email: string; password: string }) =>
    request('/auth/login', { method: 'POST', body, auth: false }),
  me: () => request('/auth/me'),

  // publications
  publications: (params?: { q?: string; lang?: string }) => {
    const qs = new URLSearchParams()
    if (params?.q) qs.set('q', params.q)
    if (params?.lang) qs.set('lang', params.lang)
    const s = qs.toString()
    return request(`/publications${s ? `?${s}` : ''}`)
  },
  publication: (slug: string) => request(`/publications/${slug}`),
  createPublication: (body: any) => request('/publications', { method: 'POST', body }),

  // posts
  posts: (params?: { publication_slug?: string; lang?: string }) => {
    const qs = new URLSearchParams()
    if (params?.publication_slug) qs.set('publication_slug', params.publication_slug)
    if (params?.lang) qs.set('lang', params.lang)
    const s = qs.toString()
    return request(`/posts${s ? `?${s}` : ''}`)
  },
  post: (id: string) => request(`/posts/${id}`),
  createPost: (body: any) => request('/posts', { method: 'POST', body }),
  deletePost: (id: string) => request(`/posts/${id}`, { method: 'DELETE' }),

  // subscriptions
  subscribe: (slug: string, body: { plan: string; method?: string; phone?: string }) =>
    request(`/publications/${slug}/subscribe`, { method: 'POST', body }),

  // comments
  comments: (postId: string) => request(`/posts/${postId}/comments`, { auth: false }),
  addComment: (postId: string, body: string) =>
    request(`/posts/${postId}/comments`, { method: 'POST', body: { body } }),

  // dashboard & stats
  dashboard: () => request('/dashboard'),
  stats: () => request('/stats', { auth: false }),
}

export const PLANS: Record<string, { price: number }> = {
  free: { price: 0 },
  monthly: { price: 2000 },
  yearly: { price: 20000 },
}

export const PAYMENT_METHODS = ['orange_money', 'mtn_momo', 'moov_money', 'wave', 'card'] as const
