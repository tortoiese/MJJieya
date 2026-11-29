import { useEffect, useState } from 'react'
import { UserLink } from '../components/Profile.jsx'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { safeHttpUrl } from '../lib/upload.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE, canAccess } from '../config/nav.js'
import Comments from '../components/Comments.jsx'
import { Button, Card, EmptyState, Field, Icon, ImageGallery, ImagePicker, Input, Markdown, PageHead, Pagination, SearchBox, Select, Skeleton, Tag, Textarea, fmtDate, useAsync, useToast } from '../components/ui/index.jsx'

// 범용 게시판 엔진: 설정 객체 하나로 게시판을 추가할 수 있다.
export const BOARDS = {
  notice: {
    key: 'notice', title: '공지사항', eyebrow: 'Notice', desc: '동아리 소식과 일정을 확인하세요.',
    writeRole: 'admin', layout: 'list', empty: '아직 등록된 공지가 없습니다.',
    tabs: [['club', '동아리 공지'], ['ctf', 'CTF'], ['job', '보안 채용공고'], ['bootcamp', '부트캠프']],
    fields: [{ name: 'pinned', label: '상단 고정', type: 'check' }, { name: 'important', label: '중요 표시', type: 'check' }],
  },
  alumni: {
    key: 'alumni', title: '선배의 한마디', eyebrow: 'Alumni', desc: '졸업한 선배들이 후배에게 전하는 이야기.',
    writeRole: 'alumni', layout: 'cards', empty: '아직 등록된 이야기가 없습니다.', filterGen: true, approval: true,
    fields: [{ name: 'org', label: '현 소속 (회사/분야)', type: 'text' }, { name: 'showOrg', label: '소속 공개', type: 'check' }, { name: 'showName', label: '실명 공개 (해제 시 "n기 졸업생"으로 표기)', type: 'check' }],
  },
  free: {
    key: 'free', title: '자유게시판', eyebrow: 'Community', desc: '부원끼리 자유롭게 이야기하는 공간입니다. 질문·잡담·후기 무엇이든 좋아요.',
    writeRole: 'any', layout: 'list', empty: '아직 글이 없습니다. 첫 글을 남겨 보세요!', comments: true, authorEdit: true,
    fields: [{ name: 'pinned', label: '상단 고정 (운영진)', type: 'check', adminOnly: true }],
  },
}

const SIZE = 8
const CAT_LABEL = { club: '동아리 공지', ctf: 'CTF', job: '채용공고', bootcamp: '부트캠프' }
const dday = (s) => { if (!s) return ''; const n = Math.ceil((new Date(`${s}T23:59:59`) - Date.now()) / 864e5); return n < 0 ? '마감' : n === 0 ? 'D-DAY' : `D-${n}` }
// 채용·부트캠프 글의 기관/마감/링크 요약
function ExternalInfo({ p }) {
  if (!p.category || p.category === 'club') return null
  const url = safeHttpUrl(p.link)
  return (
    <div className="card" style={{ padding: 'var(--s-4)', margin: 'var(--s-4) 0' }}>
      <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>
        {p.org && <div className="row row--between"><dt className="muted">{p.category === 'job' ? '기업·기관' : p.category === 'ctf' ? '주최' : '운영 기관'}</dt><dd style={{ margin: 0 }}>{p.org}</dd></div>}
        {p.deadline && <div className="row row--between"><dt className="muted">마감일</dt><dd style={{ margin: 0 }} className="mono">{p.deadline} <Tag tone={dday(p.deadline) === '마감' ? 'neutral' : 'accent'}>{dday(p.deadline)}</Tag></dd></div>}
        {url && <div className="row row--between"><dt className="muted">공고 링크</dt><dd style={{ margin: 0 }}><a href={url} target="_blank" rel="noopener noreferrer">{url} <Icon name="link" size={12} /></a></dd></div>}
      </dl>
    </div>)
}

export function BoardList({ cfg }) {
  const { role, user } = useAuth()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [gen, setGen] = useState('')
  const [sp, setSp] = useSearchParams()
  const tab = cfg.tabs ? (cfg.tabs.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : cfg.tabs[0][0]) : ''
  const { loading, data } = useAsync(() => api.boardList(cfg.key, { page, size: SIZE, q, filter: { gen, category: tab } }), [cfg.key, page, q, gen, tab])
  const counts = useAsync(() => (cfg.comments ? api.commentCounts(`${cfg.key}:`) : Promise.resolve({})), [cfg.key])
  // 'any' 게시판은 이용 가능한 사람 누구나 작성. 졸업생은 운영진이 'alumniWrite' 를 부여한 경우에만 선배의 한마디 작성 가능
  const canWrite = cfg.writeRole === 'any' || role === 'admin' || (role === cfg.writeRole && (role !== 'alumni' || canAccess('alumniWrite', role, user?.grants)))
  return (
    <>
      <PageHead eyebrow={cfg.eyebrow} title={cfg.title} action={canWrite && <Button variant="primary" to={`${LMS_BASE}/${cfg.key}/new${tab ? `?tab=${tab}` : ''}`}><Icon name="plus" size={16} />글쓰기</Button>}>{cfg.desc}</PageHead>
      <div className="container section--tight" style={{ paddingBottom: 0 }}>
        {cfg.tabs && <div className="tabs" role="tablist" style={{ marginTop: 'var(--s-5)' }}>{cfg.tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setSp(k === cfg.tabs[0][0] ? {} : { tab: k }); setPage(1) }}>{l}</button>)}</div>}
        <div className="toolbar" style={{ marginTop: 'var(--s-6)' }}>
          <div className="grow"><SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="제목·내용 검색" /></div>
          {cfg.filterGen && <div style={{ width: 150 }}><Select value={gen} onChange={(e) => { setGen(e.target.value); setPage(1) }} aria-label="기수"><option value="">전체 기수</option>{[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>{g}기</option>)}</Select></div>}
        </div>
        {loading ? <div className="stack"><Skeleton h={72} /><Skeleton h={72} /><Skeleton h={72} /></div>
          : !data.items.length ? <EmptyState title={q ? '검색 결과가 없습니다' : cfg.empty}>{q ? '다른 키워드로 검색해 보세요.' : '곧 새로운 글이 올라옵니다.'}</EmptyState>
          : cfg.layout === 'cards' ? (
            <div className="grid grid--3">{data.items.map((p) => (
              <Card key={p.id} to={`${LMS_BASE}/${cfg.key}/${p.id}`} className="alumni-card">
                {p.images?.[0] && <img className="card-thumb" src={p.images[0]} alt="" loading="lazy" />}
                <div className="row row--between"><Tag tone="accent">{p.gen}기</Tag>{p.status === 'pending' && <Tag tone="warning">승인 대기</Tag>}</div>
                <h3>{p.title}</h3><p className="snip">{p.body.replace(/[*#>_`]/g, '')}</p>
                <div className="faint" style={{ fontSize: 'var(--fs-xs)', marginTop: 'auto' }}>{p.author}{p.showOrg && p.org ? ` · ${p.org}` : ''}</div>
              </Card>))}</div>
          ) : (
            <div className="post-list">{data.items.map((p) => (
              <Link key={p.id} to={`${LMS_BASE}/${cfg.key}/${p.id}`} className={`post-row ${p.pinned ? 'is-pinned' : ''}`}>
                <div><h3>{p.pinned && <Icon name="pin" size={15} />}{p.important && <Tag tone="danger">중요</Tag>}{p.title}</h3>
                  <div className="meta">{p.category && p.category !== 'club' && <>{p.org && <span>{p.org}</span>}{p.deadline && <span>마감 {p.deadline} ({dday(p.deadline)})</span>}</>}<span>{p.author}</span><span>{fmtDate(p.createdAt)}</span><span>조회 {p.views}</span>{p.images?.length > 0 && <span>사진 {p.images.length}</span>}{cfg.comments && <span>댓글 {counts.data?.[`${cfg.key}:${p.id}`] || 0}</span>}</div></div>
                <Icon name="right" size={18} />
              </Link>))}</div>
          )}
        {data && <Pagination page={page} total={data.total} size={SIZE} onChange={setPage} />}
      </div>
    </>
  )
}

export function BoardDetail({ cfg }) {
  const { id } = useParams()
  const { role, user } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const { loading, data, error, reload } = useAsync(() => api.boardGet(cfg.key, id), [cfg.key, id])
  if (loading) return <div className="container section"><Skeleton h={40} w="60%" /></div>
  if (error) return <div className="container section"><EmptyState icon="file" title="게시글을 찾을 수 없습니다" action={<Button to={`${LMS_BASE}/${cfg.key}`}>목록으로</Button>}>삭제되었거나 존재하지 않는 글입니다.</EmptyState></div>
  const p = data
  return (
    <div className="container section">
      <div className="crumbs"><Link to={p.category && p.category !== 'club' ? `${LMS_BASE}/${cfg.key}?tab=${p.category}` : `${LMS_BASE}/${cfg.key}`}>{cfg.title}</Link><span>/</span><span>상세</span></div>
      <article className="article">
        <div className="row row--wrap" style={{ marginBottom: 'var(--s-3)' }}>
          {p.category && p.category !== 'club' && <Tag tone="accent">{CAT_LABEL[p.category]}</Tag>}{p.important && <Tag tone="danger">중요</Tag>}{p.gen && <Tag tone="accent">{p.gen}기</Tag>}{p.status === 'pending' && <Tag tone="warning">승인 대기 (본인·운영진만 보임)</Tag>}
        </div>
        <h1>{p.title}</h1>
        <div className="meta"><span><UserLink id={cfg.key === 'alumni' && p.showName === false ? null : p.authorId} name={p.author} /></span>{p.showOrg && p.org && <span>{p.org}</span>}<span>{fmtDate(p.createdAt)}</span><span>조회 {p.views}</span></div>
        <ExternalInfo p={p} />
        <Markdown text={p.body} />
        <ImageGallery images={p.images} />
        <div className="row row--between" style={{ marginTop: 'var(--s-7)' }}>
          <Button variant="outline" to={`${LMS_BASE}/${cfg.key}`}><Icon name="left" size={16} />목록</Button>
          {(role === 'admin' || (cfg.authorEdit && p.authorId === user?.id)) && (
            <div className="row">
              {role === 'admin' && cfg.approval && p.status === 'pending' && <Button variant="primary" onClick={async () => { await api.alumniApprove(p.id, 'approved'); toast('승인되었습니다'); reload() }}>승인</Button>}
              {cfg.authorEdit && p.authorId === user?.id && <Button variant="outline" to={`${LMS_BASE}/${cfg.key}/${p.id}/edit`}>수정</Button>}
              <Button variant="danger" onClick={async () => { if (confirm('삭제할까요? 달린 댓글도 함께 삭제됩니다.')) { try { await api.boardDelete(cfg.key, p.id); nav(`${LMS_BASE}/${cfg.key}`) } catch (e) { toast(e.message, 'danger') } } }}>삭제</Button>
            </div>)}
        </div>
        {p.status !== 'pending' && <Comments target={`${cfg.key}:${p.id}`} />}
      </article>
    </div>
  )
}

export function BoardEditor({ cfg, edit = false }) {
  const { role, user } = useAuth()
  const { id } = useParams()
  const nav = useNavigate(); const toast = useToast()
  const [sp] = useSearchParams()
  const [f, setF] = useState({ title: '', body: '', showOrg: true, showName: true, pinned: false, important: false, org: '', images: [], category: cfg.tabs?.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'club', deadline: '', link: '' })
  const post = useAsync(() => (edit ? api.boardGet(cfg.key, id, { view: false }) : Promise.resolve(null)), [cfg.key, id, edit])
  useEffect(() => { if (post.data) setF((x) => ({ ...x, ...post.data })) }, [post.data])
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      await api.boardSave(cfg.key, edit ? { ...f, id } : f, cfg.writeRole)
      toast(edit ? '수정되었습니다.' : cfg.approval ? '등록되었습니다. 운영진 승인 후 공개됩니다.' : '등록되었습니다.')
      nav(canAccess('member', role, user?.grants, cfg.key) ? (edit ? `${LMS_BASE}/${cfg.key}/${id}` : `${LMS_BASE}/${cfg.key}`) : '/')
    }
    catch (err) { toast(err.message, 'danger') } finally { setBusy(false) }
  }
  if (edit && post.loading) return <div className="container section"><Skeleton h={40} w="60%" /></div>
  if (edit && post.error) return <div className="container section"><EmptyState icon="file" title="게시글을 찾을 수 없습니다" action={<Button to={`${LMS_BASE}/${cfg.key}`}>목록으로</Button>} /></div>
  return (
    <>
      <PageHead eyebrow={cfg.eyebrow} title={`${cfg.title} ${edit ? '수정' : '작성'}`}>Markdown을 지원합니다.</PageHead>
      <form className="container section stack" style={{ maxWidth: 780 }} onSubmit={submit}>
        {cfg.tabs && <Field label="분류"><Select value={f.category || 'club'} onChange={set('category')}>{cfg.tabs.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>}
        {cfg.tabs && f.category && f.category !== 'club' && (
          <div className="grid grid--3">
            <Field label={f.category === 'job' ? '기업·기관' : f.category === 'ctf' ? '주최' : '운영 기관'}><Input maxLength={60} value={f.org || ''} onChange={set('org')} /></Field>
            <Field label="마감일" hint="선택"><Input type="date" value={f.deadline || ''} onChange={set('deadline')} /></Field>
            <Field label="공고 링크" hint="http(s) · 선택"><Input maxLength={500} value={f.link || ''} onChange={set('link')} placeholder="https://" /></Field>
          </div>)}
        <Field label="제목"><Input required maxLength={120} value={f.title} onChange={set('title')} placeholder="제목을 입력하세요" /></Field>
        <Field label="본문 (Markdown)"><Textarea required style={{ minHeight: 280 }} value={f.body} onChange={set('body')} /></Field>
        <div className="field"><span className="field__label">사진 첨부 (선택)</span><ImagePicker value={f.images || []} onChange={(images) => setF({ ...f, images })} /></div>
        {cfg.fields.filter((x) => !(x.adminOnly && role !== 'admin')).map((x) => x.type === 'check'
          ? <label key={x.name} className="check"><input type="checkbox" checked={!!f[x.name]} onChange={set(x.name)} />{x.label}</label>
          : <Field key={x.name} label={x.label}><Input value={f[x.name]} onChange={set(x.name)} /></Field>)}
        {cfg.approval && <div className="alert alert--info">작성한 글은 운영진 승인 후 공개됩니다. 공개 범위(소속·실명)는 본인이 선택합니다.</div>}
        <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : edit ? '수정' : '등록'}</Button><Button variant="ghost" onClick={() => nav(-1)}>취소</Button></div>
      </form>
    </>
  )
}
