import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { WIKI_EDIT_ACCESS, canAccess } from '../config/nav.js'
import { Button, EmptyState, Field, Icon, Input, Markdown, PageHead, SearchBox, Select, Skeleton, Tag, Textarea, fmtDate, useAsync, useToast } from '../components/ui/index.jsx'

// 위키 = 기수별 부원 디렉터리 + 개인 프로필. (wiki.mjsec.kr 의 구성과 데이터를 그대로 이전)
// 열람은 누구나, 편집은 부원·운영진. 프론트 가드 + api 의 gate 모두에서 검사하며 실제 서버에서도 반드시 검증해야 한다.

const PROFILE_TEMPLATE = `## 개요

## 기본 정보

- 이름:
- 전공:
- 역할:
- MBTI:
- 관심분야:
- 사는지역:

## 좋아하는 것 / 취향

## 활동 기록

## 수상 기록

## 취미

## 논란

## 여담
`

function Hl({ text, q }) {
  const k = q.trim()
  const i = k ? text.indexOf(k) : -1
  if (i < 0) return text
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + k.length)}</mark>{text.slice(i + k.length)}</>
}

export function WikiHome() {
  const { role, user } = useAuth()
  const canEdit = canAccess(WIKI_EDIT_ACCESS, role, user?.grants, 'wikiEdit')
  const { loading, data } = useAsync(() => api.wikiTree(), [])
  const [q, setQ] = useState('')
  const gens = useMemo(() => (data?.generations || []).map((g) => ({ ...g, shown: q.trim() ? g.members.filter((m) => m.name.includes(q.trim())) : g.members })).filter((g) => g.shown.length), [data, q])
  const total = (data?.generations || []).reduce((a, g) => a + g.members.length, 0)
  const jump = (id) => document.getElementById(`gen-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <>
      <PageHead eyebrow="Wiki" title={data?.intro.title || 'MJSEC Members 👾'} action={canEdit && <Button variant="primary" to="/wiki/new"><Icon name="plus" size={16} />새 프로필</Button>}>
        누구나 열람할 수 있고, 편집은 부원·운영진만 가능합니다.{data ? ` · 총 ${total}명` : ''}
      </PageHead>
      <div className="container wikihome">
        {data && (
          <blockquote className="wikihome__quote">
            <p><b>{data.intro.tagline}</b></p>
            <p className="muted">{data.intro.desc}</p>
            {data.intro.image && <img src={data.intro.image} alt="MJSEC 단체 사진" loading="lazy" />}
          </blockquote>
        )}
        <div className="toolbar"><div className="grow"><SearchBox value={q} onChange={setQ} placeholder="이름으로 검색" /></div></div>
        {data && !q && <div className="wjump">{data.generations.map((g) => <Tag key={g.id} onClick={() => jump(g.id)}>{g.label}</Tag>)}</div>}
        {loading ? <div className="stack"><Skeleton h={120} /><Skeleton h={120} /></div>
          : !gens.length ? <EmptyState icon="users" title="검색 결과가 없습니다">다른 이름으로 검색해 보세요.</EmptyState>
          : gens.map((g) => (
            <section key={g.id} id={`gen-${g.id}`} className="wgen">
              <h2>{g.label}<span className="wgen__n">{g.shown.length}명</span></h2>
              <details className="wgen__box" open>
                <summary>{g.term || '멤버'}</summary>
                <div className="wchips">{g.shown.map((m) => <Link key={m.path} to={`/wiki/${m.path}`} className="wchip"><Hl text={m.name} q={q} /></Link>)}</div>
              </details>
            </section>
          ))}
        {data && !q && (
          <section className="wgen">
            <h2>명예의 전당</h2>
            <ul className="wlist">{data.hof.map((h) => <li key={h.label}><b>{h.label}</b>{h.note && <span className="muted"> — {h.note}</span>}</li>)}</ul>
            <Button variant="outline" size="sm" to="/hall-of-fame">명예의 전당 보기 <Icon name="arrow" size={14} /></Button>
          </section>
        )}
      </div>
    </>
  )
}

export function WikiPage() {
  const path = useParams()['*']
  const { role, user } = useAuth()
  const canEdit = canAccess(WIKI_EDIT_ACCESS, role, user?.grants, 'wikiEdit')
  const { loading, data: p } = useAsync(() => api.wikiGet(path), [path])
  const tree = useAsync(() => api.wikiTree(), [])
  const ref = useRef()
  const [toc, setToc] = useState([])
  useEffect(() => {
    const hs = ref.current ? [...ref.current.querySelectorAll('h2')] : []
    hs.forEach((h, i) => { h.id = `sec-${i}` })
    setToc(hs.map((h, i) => ({ id: `sec-${i}`, text: h.textContent.trim() })).filter((x) => x.text))
  }, [p])
  const gen = tree.data?.generations.find((g) => g.id === path.split('/')[1])
  const siblings = gen ? gen.members.filter((m) => m.path !== path) : []
  return (
    <>
      <PageHead eyebrow={gen ? `Members / ${gen.label}` : 'Wiki'} title={p?.title || '문서를 찾을 수 없습니다'} action={canEdit && p && <Button variant="outline" to={`/wiki/edit/${path}`}><Icon name="edit" size={14} />편집</Button>}>
        {gen?.term}
      </PageHead>
      <div className="container wikipage">
        <div className="crumbs"><Link to="/wiki">← 멤버 목록</Link></div>
        {loading && !p ? <Skeleton h={360} /> : !p ? (
          <EmptyState icon="book" title="문서를 찾을 수 없습니다" action={<Button to="/wiki">멤버 목록으로</Button>}>삭제되었거나 존재하지 않는 문서입니다.</EmptyState>
        ) : (
          <div className="wikipage__grid">
            <aside className="wikipage__toc" aria-label="목차">
              <div className="wikipage__toc-t">목차</div>
              {toc.map((t) => <button key={t.id} onClick={() => document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{t.text}</button>)}
            </aside>
            <div className="stack">
              <article className="card wiki__doc">
                <div ref={ref}><Markdown className="wikidoc" text={p.body} /></div>
                <div className="wiki__meta" style={{ marginTop: 'var(--s-6)', marginBottom: 0, borderBottom: 0, paddingBottom: 0 }}>마지막 수정 {p.updatedBy} · {fmtDate(p.updatedAt)}</div>
                {!canEdit && (
                  <div className="alert alert--info" style={{ marginTop: 'var(--s-4)' }}>
                    {user ? '이 문서는 현역 부원과 운영진만 편집할 수 있습니다.' : <>문서 편집은 부원 전용입니다. <Link to={`/login?next=${encodeURIComponent(`/wiki/edit/${path}`)}`} style={{ textDecoration: 'underline' }}>로그인</Link></>}
                  </div>
                )}
              </article>
              {siblings.length > 0 && (
                <section>
                  <h3 style={{ fontSize: 'var(--fs-md)', marginBottom: 'var(--s-3)' }}>{gen.label} 다른 멤버</h3>
                  <div className="wchips">{siblings.map((m) => <Link key={m.path} to={`/wiki/${m.path}`} className="wchip">{m.name}</Link>)}</div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}

export function WikiEdit({ isNew }) {
  const path = useParams()['*']
  const { role } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const tree = useAsync(() => api.wikiTree(), [])
  const { loading, data } = useAsync(() => (isNew ? Promise.resolve(null) : api.wikiGet(path)), [path, isNew])
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!loading) setF(isNew ? { title: '', body: PROFILE_TEMPLATE, gen: '' } : { title: data?.title || '', body: data?.body || '' }) }, [loading, data, isNew])
  const gens = tree.data?.generations || []
  const gen = f?.gen || gens[0]?.id || ''
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      const target = isNew ? `members/${gen}/${f.title.trim()}` : path
      const r = await api.wikiSave({ path: target, title: f.title, body: f.body, isNew })
      toast('저장되었습니다'); nav(`/wiki/${r.path}`)
    } catch (err) { toast(err.message, 'danger'); setBusy(false) }
  }
  const del = async () => { if (confirm('이 프로필을 삭제할까요?')) { try { await api.wikiDelete(path); toast('삭제되었습니다'); nav('/wiki') } catch (err) { toast(err.message, 'danger') } } }
  return (
    <>
      <PageHead eyebrow="Wiki" title={isNew ? '새 프로필' : '프로필 편집'}>Markdown과 일부 HTML(태그·아이콘·이미지)을 지원합니다.</PageHead>
      <div className="container section--tight" style={{ paddingTop: 'var(--s-6)' }}>
        {!f ? <Skeleton h={320} /> : (!isNew && !data) ? <EmptyState icon="book" title="문서를 찾을 수 없습니다" /> : (
          <form className="stack" onSubmit={save}>
            <div className="grid grid--2">
              <Field label="이름(제목)"><Input required maxLength={30} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
              {isNew && <Field label="기수"><Select value={gen} onChange={(e) => setF({ ...f, gen: e.target.value })}>{gens.map((g) => <option key={g.id} value={g.id}>{g.label} {g.term && `· ${g.term}`}</option>)}</Select></Field>}
            </div>
            <div className="wiki__edit">
              <Field label="본문"><Textarea required style={{ minHeight: 460, fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-sm)' }} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
              <div className="field"><span className="field__label">미리보기</span><div className="card" style={{ minHeight: 460, overflow: 'auto' }}><Markdown className="wikidoc" text={f.body} /></div></div>
            </div>
            <div className="row row--between">
              <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : '저장'}</Button><Button variant="ghost" onClick={() => nav(-1)}>취소</Button></div>
              {!isNew && role === 'admin' && <Button variant="danger" onClick={del}><Icon name="trash" size={14} />삭제</Button>}
            </div>
          </form>
        )}
      </div>
    </>
  )
}
