import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, session } from '../lib/api.js'
import { canAccess } from '../config/nav.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.get())
  const login = useCallback(async (u, p) => { const s = await api.login(u, p); setUser(s); return s }, [])
  // 입부 신청(계정 생성 포함). 즉시 가입 공고면 바로 로그인된다.
  const apply = useCallback(async (d) => { const r = await api.recruitApply(d); if (r.user) setUser(r.user); return r }, [])
  const logout = useCallback(async () => { await api.logout(); setUser(null) }, [])
  // 프로필 수정 등 후 세션 사용자 갱신
  const refresh = useCallback(async () => { const s = await api.refreshMe(); setUser(s); return s }, [])
  // 운영진이 등급/권한을 바꿨을 수 있으니 앱 시작 시 한 번 동기화
  useEffect(() => { if (session.get()) api.refreshMe().then(setUser).catch(() => {}) }, [])
  const value = useMemo(() => ({ user, role: user?.role || 'guest', login, apply, logout, refresh }), [user, login, apply, logout, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// 라우트 가드. 비로그인 → /login?next=원래경로, 권한 부족 → /403
// feature: 졸업생은 운영진이 부여한 기능(grants)에 포함될 때만 통과
export function Guard({ access, feature, children }) {
  const { role, user } = useAuth()
  const loc = useLocation()
  if (canAccess(access, role, user?.grants, feature)) return children
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <Navigate to="/403" replace />
}
