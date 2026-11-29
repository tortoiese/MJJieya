import { useState } from 'react'
import { UserAvatar, UserLink } from './Profile.jsx'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { Avatar, Button, Icon, Tag, Textarea, useAsync, useToast } from './ui/index.jsx'

const ROLE = { admin: ['운영진', 'accent'], alumni: ['졸업생', 'info'], member: null }

function timeAgo(iso) {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return '방금 전'
  if (m < 60) return `${m}분 전`
  if (m < 1440) return `${Math.floor(m / 60)}시간 전`
  if (m < 43200) return `${Math.floor(m / 1440)}일 전`
  return new Date(iso).toLocaleDateString('ko-KR')
}

// 범용 댓글 컴포넌트. target 문자열 하나로 게시판·커리큘럼 어디에든 붙인다.
// 본문은 텍스트로만 렌더링하므로(React 이스케이프) XSS 에 안전하다. 서버에서도 길이·권한을 검증해야 한다.
export default function Comments({ target, onChange, compact, canModerate }) {
  const { user } = useAuth()
  const loc = useLocation()
  const toast = useToast()
  const { loading, data, reload } = useAsync(() => api.commentList(target), [target])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = data || []

  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.commentAdd(target, text); setText(''); await reload(); onChange?.() }
    catch (err) { toast(err.message, 'danger') } finally { setBusy(false) }
  }
  const remove = async (id) => {
    if (!confirm('댓글을 삭제할까요?')) return
    try { await api.commentDelete(id); reload(); onChange?.() } catch (err) { toast(err.message, 'danger') }
  }

  return (
    <section className={`cmt ${compact ? 'cmt--compact' : ''}`} aria-label="댓글">
      <h3 className="cmt__title"><Icon name="msg" size={16} />댓글 <span className="cmt__count">{list.length}</span></h3>
      {loading && !data ? null : list.length === 0 ? <p className="cmt__empty">첫 댓글을 남겨 보세요.</p> : (
        <ul className="cmt__list">
          {list.map((c) => {
            const r = ROLE[c.role]
            const mine = user?.id === c.userId
            return (
              <li key={c.id} className="cmt__item">
                <UserAvatar id={c.userId} name={c.author} />
                <div className="cmt__main">
                  <div className="cmt__meta">
                    <b><UserLink id={c.userId} name={c.author} /></b>{r && <Tag tone={r[1]}>{r[0]}</Tag>}<time>{timeAgo(c.createdAt)}</time>
                    {(mine || user?.role === 'admin' || canModerate) && <button className="cmt__del" onClick={() => remove(c.id)} aria-label="댓글 삭제"><Icon name="trash" size={14} /></button>}
                  </div>
                  <p className="cmt__body">{c.body}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {user ? (
        <form className="cmt__form" onSubmit={submit}>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="댓글을 입력하세요" aria-label="댓글 입력" style={{ minHeight: 84 }} />
          <div className="row row--between"><span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{text.length}/1000</span><Button variant="primary" size="sm" type="submit" disabled={busy || !text.trim()}>{busy ? '등록 중…' : '댓글 등록'}</Button></div>
        </form>
      ) : (
        <div className="cmt__login">댓글을 작성하려면 <Link to={`/login?next=${encodeURIComponent(loc.pathname)}`}>로그인</Link>이 필요합니다.</div>
      )}
    </section>
  )
}
