import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, session } from '../lib/api.js'
import { canAccess } from '../config/nav.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.get())
  const login = useCallback(async (u, p) => { const s = await api.login(u, p); setUser(s); return s }, [])
  const logout = useCallback(async () => { await api.logout(); setUser(null) }, [])
  const value = useMemo(() => ({ user, role: user?.role || 'guest', login, logout }), [user, login, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// 라우트 가드. 비로그인 → /login?next=원래경로, 권한 부족 → /403
export function Guard({ access, children }) {
  const { role, user } = useAuth()
  const loc = useLocation()
  if (canAccess(access, role)) return children
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <Navigate to="/403" replace />
}
