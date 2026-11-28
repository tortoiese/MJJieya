import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { photoOf } from '../../lib/api.js'

export const Icon = ({ name, size = 18 }) => {
  const p = {
    search: 'M21 21l-4.3-4.3M11 18a7 7 0 100-14 7 7 0 000 14z',
    lock: 'M6 11V8a6 6 0 1112 0v3M5 11h14v10H5z',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    left: 'M15 6l-6 6 6 6',
    right: 'M9 6l6 6-6 6',
    menu: 'M4 7h16M4 12h16M4 17h16',
    x: 'M6 6l12 12M18 6L6 18',
    sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 17a5 5 0 100-10 5 5 0 000 10z',
    moon: 'M21 13A9 9 0 1111 3a7 7 0 0010 10z',
    file: 'M14 3H6v18h12V7zM14 3v4h4',
    download: 'M12 3v12m0 0l-4-4m4 4l4-4M4 21h16',
    plus: 'M12 5v14M5 12h14',
    pin: 'M12 17v5M9 3h6l-1 6 4 4H6l4-4z',
    check: 'M5 13l4 4L19 7',
    trophy: 'M8 21h8M12 17v4M7 4h10v6a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3',
    book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5',
    users: 'M16 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-2a4 4 0 00-3-3.9M16 3.1a3.5 3.5 0 010 6.8',
    flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
    mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM19 11a7 7 0 01-14 0M12 18v3',
    terminal: 'M4 17l6-5-6-5M12 19h8',
    inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    copy: 'M9 9h11v12H9zM5 15V3h10',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    msg: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z',
    clip: 'M20 11l-8.5 8.5a5 5 0 01-7-7L13 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L14 7',
    link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  }[name]
  if (name === 'instagram') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3.5A5.5 5.5 0 1 1 6.5 13 5.5 5.5 0 0 1 12 7.5Zm0 2A3.5 3.5 0 1 0 15.5 13 3.5 3.5 0 0 0 12 9.5Zm5-2.25a1.25 1.25 0 1 1-1.25 1.25A1.25 1.25 0 0 1 17 7.25Z" /></svg>
  if (name === 'github') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.48 0-.24-.01-.87-.01-1.71-2.78.62-3.37-1.36-3.37-1.36-.45-1.18-1.1-1.5-1.1-1.5-.9-.63.07-.62.07-.62 1 .07 1.52 1.05 1.52 1.05.89 1.55 2.34 1.1 2.91.84.09-.66.35-1.1.63-1.35-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.74-.1-.26-.45-1.3.1-2.71 0 0 .85-.28 2.8 1.05.81-.23 1.68-.35 2.55-.35.87 0 1.74.12 2.55.35 1.95-1.34 2.8-1.05 2.8-1.05.55 1.41.2 2.45.1 2.71.64.71 1.03 1.62 1.03 2.74 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.68.49A10.06 10.06 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z" /></svg>
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={p} />
    </svg>
  )
}

export function Button({ variant, size, block, to, as, className = '', children, ...rest }) {
  const cls = ['btn', variant && `btn--${variant}`, size && `btn--${size}`, block && 'btn--block', className].filter(Boolean).join(' ')
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>
  return <button type="button" className={cls} {...rest}>{children}</button>
}

export const Card = ({ to, className = '', children, ...r }) =>
  to ? <Link to={to} className={`card card--link ${className}`} {...r}>{children}</Link> : <div className={`card ${className}`} {...r}>{children}</div>

export const Tag = ({ tone, active, onClick, children }) => {
  const cls = `tag ${tone ? `tag--${tone}` : ''} ${active ? 'is-active' : ''}`
  return onClick ? <button type="button" className={cls} onClick={onClick}>{children}</button> : <span className={cls}>{children}</span>
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      {label && <span className="field__label">{label}</span>}
      {children}
      {error ? <span className="field__error" role="alert">{error}</span> : hint && <span className="field__hint">{hint}</span>}
    </label>
  )
}
export const Input = (p) => <input className="input" {...p} />
export const Textarea = (p) => <textarea className="textarea" {...p} />
export const Select = ({ children, ...p }) => <select className="select" {...p}>{children}</select>
export const SearchBox = ({ value, onChange, placeholder = '검색' }) => (
  <div className="search"><Icon name="search" size={16} /><input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></div>
)

export const Table = ({ head, children }) => (
  <div className="table-wrap"><table className="table"><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
)

export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal__head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="닫기"><Icon name="x" /></button></div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>, document.body)
}

export function Pagination({ page, total, size, onChange }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages <= 1) return null
  return (
    <nav className="pager" aria-label="페이지">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="이전"><Icon name="left" size={16} /></button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <button key={n} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)}>{n}</button>)}
      <button disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="다음"><Icon name="right" size={16} /></button>
    </nav>
  )
}

export const EmptyState = ({ icon = 'inbox', title, children, action }) => (
  <div className="empty"><div className="empty__icon"><Icon name={icon} size={24} /></div><h3>{title}</h3><p>{children}</p>{action && <div style={{ marginTop: 'var(--s-4)' }}>{action}</div>}</div>
)

export const Skeleton = ({ h = 20, w = '100%' }) => <div className="skeleton" style={{ height: h, width: w }} />

// 서버측 sanitize 가 원칙이며, 클라이언트도 DOMPurify 로 이중 방어한다.
// 위키 프로필이 쓰는 svg 아이콘·video 는 허용하고, style 속성·form·iframe 등은 막는다(오버레이/피싱 방지).
let purifyReady = false
const PURIFY = {
  USE_PROFILES: { html: true, svg: true },
  ADD_ATTR: ['controls', 'playsinline', 'preload', 'target'],
  FORBID_ATTR: ['style'],
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed'],
}
export function Markdown({ text, className = '' }) {
  const nav = useNavigate()
  const html = useMemo(() => {
    if (!purifyReady) {
      purifyReady = true
      DOMPurify.addHook('afterSanitizeAttributes', (node) => {
        if (node.tagName === 'A' && /^https?:\/\//i.test(node.getAttribute('href') || '')) { node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer') }
      })
    }
    return DOMPurify.sanitize(marked.parse(text || '', { breaks: true }), PURIFY)
  }, [text])
  const onClick = (e) => {
    const a = e.target.closest?.('a'); if (!a) return
    const href = a.getAttribute('href') || ''
    if (href.startsWith('/') && !href.startsWith('//') && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); nav(href) }
  }
  return <div className={`prose ${className}`} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
}

export function PageHead({ eyebrow, title, children, action }) {
  return (
    <header className="page-head"><div className="container row row--between row--wrap" style={{ alignItems: 'flex-end', gap: 'var(--s-5)' }}>
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{children && <p>{children}</p>}</div>{action}
    </div></header>
  )
}

// toast
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((msg, tone) => {
    const id = Math.random()
    setItems((l) => [...l, { id, msg, tone }])
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3200)
  }, [])
  return <ToastCtx.Provider value={push}>{children}<div className="toast-host" role="status" aria-live="polite">{items.map((t) => <div key={t.id} className={`toast ${t.tone === 'danger' ? 'toast--danger' : ''}`}>{t.msg}</div>)}</div></ToastCtx.Provider>
}

export const fmtDate = (iso) => new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\.\s/g, '.').replace(/\.$/, '')
export const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`)
export function timeAgo(iso) {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return '방금 전'
  if (m < 60) return `${m}분 전`
  if (m < 1440) return `${Math.floor(m / 60)}시간 전`
  if (m < 43200) return `${Math.floor(m / 1440)}일 전`
  return new Date(iso).toLocaleDateString('ko-KR')
}

// 데이터 로딩 훅
export function useAsync(fn, deps) {
  const [state, set] = useState({ loading: true, data: null, error: null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    set((s) => ({ ...s, loading: true }))
    fn().then((data) => alive && set({ loading: false, data, error: null })).catch((error) => alive && set({ loading: false, data: null, error }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  return { ...state, reload: () => setTick((t) => t + 1) }
}

// 프로필 사진이 있으면 사진, 없으면 이름 첫 글자. userId 만 주면 저장된 사진을 찾아 쓴다.
export function Avatar({ userId, name, photo, size, title, className = '' }) {
  const src = photo === undefined ? photoOf(userId) : photo
  const st = size ? { width: size, height: size, fontSize: Math.round(size * 0.4) } : undefined
  if (src) return <img className={`avatar avatar--img ${className}`} src={src} alt="" title={title} style={st} />
  return <span className={`avatar ${className}`} title={title} style={st}>{(name || '?')[0]}</span>
}
