import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { NAV_GROUPS, NAV_ITEMS, canAccess } from '../../config/nav.js'
import { SOCIAL } from '../../config/site.js'
import { useAuth } from '../../auth/AuthContext.jsx'
import { ProfileProvider } from '../Profile.jsx'
import { api } from '../../lib/api.js'
import { Avatar, Button, Icon } from '../ui/index.jsx'

export const Logo = () => (
  <Link to="/" className="logo" aria-label="MJSEC 홈">
    <img className="logo__img logo__img--light" src="/logo-light.png" alt="" />
    <img className="logo__img logo__img--dark" src="/logo-dark.png" alt="" />
    <span className="logo__text">MJ<em>SEC</em></span>
  </Link>
)

function useTheme() {
  const [t, setT] = useState(() => { try { return localStorage.getItem('mjsec.theme') || 'dark' } catch { return 'dark' } })
  useEffect(() => { document.documentElement.dataset.theme = t; try { localStorage.setItem('mjsec.theme', t) } catch { /* noop */ } }, [t])
  return [t, () => setT(t === 'dark' ? 'light' : 'dark')]
}

function NavGroup({ g, role, pathname }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef()
  const active = g.items.some((i) => pathname === i.path || pathname.startsWith(i.path + '/')) || (g.key === 'lms' && pathname.startsWith('/lms'))
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const out = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const single = g.items.length === 1
  return (
    <div className={`nav__item ${open ? 'is-open' : ''}`} ref={ref} onMouseEnter={() => !single && setOpen(true)} onMouseLeave={() => setOpen(false)}>
      {single ? (
        <NavLink to={g.items[0].path} className={`nav__link ${active ? 'is-active' : ''}`}>{g.label}{!canAccess(g.items[0].access, role, user?.grants, g.items[0].key) && <span className="nav__lock"><Icon name="lock" size={12} /></span>}</NavLink>
      ) : (
        <>
          <Link to={g.path} className={`nav__link ${active ? 'is-active' : ''}`} aria-haspopup="true" aria-expanded={open} onFocus={() => setOpen(true)}>
            {g.label}<svg className="nav__caret" width="10" height="10" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 1 5 5 5-5" /></svg>
          </Link>
          <div className="nav__menu" role="menu">
            <div className="nav__panel">
              {g.items.map((i) => (
                <div key={i.key} className={`nav__entry ${i.children ? 'has-fly' : ''}`}>
                  <Link to={i.path} role="menuitem" className="nav__sub" onClick={() => setOpen(false)}>
                    <span className="nav__sub-t">{i.label}{!canAccess(i.access, role, user?.grants, i.key) && <span className="nav__lock"><Icon name="lock" size={12} /></span>}</span>
                    <span className="nav__sub-d">{i.desc}</span>
                  </Link>
                  {i.children && <div className="nav__fly" role="menu"><div className="nav__fly-in">{i.children.map((c) => <Link key={c.path} to={c.path} role="menuitem" className="nav__fly-link" onClick={() => setOpen(false)}>{c.label}</Link>)}</div></div>}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function GlobalNav() {
  const { user, role, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [theme, toggle] = useTheme()
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => setOpen(false), [loc.pathname])
  // 로그인하면 '입부 신청' 버튼/메뉴는 나타나지 않는다 (guestOnly)
  const cta = user ? null : NAV_ITEMS.find((i) => i.cta)
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !(i.guestOnly && user)) }))
  return (
    <>
      <header className="nav">
        <div className="container nav__in">
          <Logo />
          <nav className="nav__links" aria-label="주 메뉴">{groups.map((g) => <NavGroup key={g.key} g={g} role={role} pathname={loc.pathname} />)}</nav>
          <div className="nav__right">
            <button className="icon-btn" onClick={toggle} aria-label="테마 전환">{<Icon name={theme === 'dark' ? 'sun' : 'moon'} />}</button>
            {cta && <Button variant="primary" size="sm" to={cta.path} className="hide-m">{cta.label}</Button>}
            {user ? (
              <>
                {role === 'admin' && <Button variant="ghost" size="sm" to="/admin" className="hide-m">관리</Button>}
                <Link to="/me" className="userchip hide-m"><Avatar userId={user.id} name={user.name} photo={user.photo || null} />{user.name}</Link>
                <Button variant="ghost" size="sm" className="hide-m" onClick={async () => { await logout(); nav('/') }}>로그아웃</Button>
              </>
            ) : <Button variant="outline" size="sm" to="/login" className="hide-m">로그인</Button>}
            <button className="icon-btn nav__burger" onClick={() => setOpen(!open)} aria-label="메뉴" aria-expanded={open}><Icon name={open ? 'x' : 'menu'} size={22} /></button>
          </div>
        </div>
      </header>
      {open && (
        <div className="drawer">
          {groups.map((g) => (
            <section key={g.key}>
              <h4 className="drawer__h">{g.label}</h4>
              {g.items.map((i) => (
                <div key={i.key}>
                  <NavLink to={i.path} end={!!i.children} className={({ isActive }) => (isActive ? 'is-active' : '')}>{i.label}{!canAccess(i.access, role, user?.grants, i.key) && <Icon name="lock" size={16} />}</NavLink>
                  {i.children && <div className="drawer__sub">{i.children.map((c) => <Link key={c.path} to={c.path}>{c.label}</Link>)}</div>}
                </div>))}
            </section>
          ))}
          {user ? (<>
            <NavLink to="/me">내 정보</NavLink>
            {role === 'admin' && <NavLink to="/admin">관리</NavLink>}
            <Button onClick={async () => { await logout(); nav('/') }}>로그아웃</Button>
          </>) : <><Button variant="primary" to="/login">로그인</Button><Button to="/recruit">입부 신청</Button></>}
        </div>
      )}
    </>
  )
}

export function NewsBar() {
  const [items, setItems] = useState([])
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const timer = useRef()
  useEffect(() => { api.newsToday().then(setItems).catch(() => setItems([])) }, [])
  useEffect(() => {
    if (paused || items.length < 2) return
    timer.current = setInterval(() => setI((x) => (x + 1) % items.length), 5000)
    return () => clearInterval(timer.current)
  }, [paused, items.length])
  if (!items.length) return null // 뉴스 0건이면 자연스럽게 숨김
  const go = (d) => setI((x) => (x + d + items.length) % items.length)
  return (
    <div className="newsbar" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} role="region" aria-label="오늘의 보안뉴스">
      <div className="container newsbar__in">
        <span className="newsbar__label"><span className="newsbar__dot" />Today</span>
        <div className="newsbar__viewport" aria-live="off">
          {items.map((n, k) => (
            <a key={n.id} className={`newsbar__item ${k === i ? 'is-on' : ''}`} href={n.url} target="_blank" rel="noopener noreferrer" tabIndex={k === i ? 0 : -1} aria-hidden={k !== i}>
              <span className="newsbar__title">{n.title}</span>
              <span className="newsbar__sum">{n.summary}</span>
              <span className="newsbar__src">{n.source}</span>
            </a>
          ))}
        </div>
        <div className="newsbar__ctl">
          <button onClick={() => go(-1)} aria-label="이전 뉴스"><Icon name="left" size={14} /></button>
          <span className="cnt">{i + 1}/{items.length}</span>
          <button onClick={() => go(1)} aria-label="다음 뉴스"><Icon name="right" size={14} /></button>
        </div>
      </div>
    </div>
  )
}

export function Footer() {
  const { user } = useAuth()
  const col = (title, keys) => (
    <div><h4>{title}</h4><ul>{keys.map((k) => { const i = NAV_ITEMS.find((x) => x.key === k); if (i.guestOnly && user) return null; return <li key={k}><Link to={i.path}>{i.label}</Link></li> })}</ul></div>
  )
  const ext = (href, icon, label) => <li key={label}><a className="footer__ext" href={href} target="_blank" rel="noopener noreferrer"><Icon name={icon} size={15} />{label}</a></li>
  return (
    <footer className="footer">
      <div className="container footer__in">
        <div><Logo /><p className="muted" style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)', maxWidth: 320 }}>명지대학교 정보보안 동아리. 해킹을 배우고, 지키는 사람들.</p></div>
        {col('동아리', ['about', 'hof', 'recruit'])}
        {col('LMS', ['notice', 'library', 'study', 'project', 'wargame', 'alumni'])}
        <div><h4>링크</h4>
          <ul>
            <li><Link to="/wiki">위키</Link></li>
            {SOCIAL.github && ext(SOCIAL.github, 'github', 'GitHub')}
            {SOCIAL.instagram && ext(SOCIAL.instagram, 'instagram', 'Instagram')}
            {SOCIAL.discord && ext(SOCIAL.discord, 'msg', 'Discord')}
          </ul>
        </div>
      </div>
      <div className="container footer__bottom"><span>© {new Date().getFullYear()} MJSEC. All rights reserved.</span><span className="mono">made by TORTOIESE, for members</span></div>
    </footer>
  )
}

export default function AppShell() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <ProfileProvider>
      <a className="skip-link" href="#main">본문으로 건너뛰기</a>
      <GlobalNav />
      <NewsBar />
      {user?.mustChangePw && <div className="alert alert--danger" role="alert" style={{ borderRadius: 0, textAlign: 'center' }}>임시 비밀번호 상태입니다. <Link to="/me">내 정보</Link>에서 비밀번호를 변경하세요.</div>}
      <main id="main" className="page" key={pathname.split('/').slice(0, 3).join('/')}><Outlet /></main>
      <Footer />
    </ProfileProvider>
  )
}
