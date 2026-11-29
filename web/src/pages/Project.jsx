import { useState } from 'react'
import { UserAvatar, UserLink } from '../components/Profile.jsx'
import { Link, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Comments from '../components/Comments.jsx'
import { LMS_BASE } from '../config/nav.js'
import { PERMS, PERM_ROWS, PROGRESS_STATUS, PROJECT_STATUS, ROLE_DESC, ROLE_LABEL, ROLE_TONE, can } from '../config/project.js'
import { ImageGallery, ImagePicker, Avatar, Button, Card, EmptyState, Field, Icon, Input, Markdown, Modal, PageHead, Pagination, SearchBox, Select, Skeleton, Table, Tag, Textarea, fmtDate, timeAgo, useAsync, useToast } from '../components/ui/index.jsx'

const P = `${LMS_BASE}/project`
const ORDER = { PM: 0, PL: 1, MEMBER: 2 }
const split = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)
const rid = () => `c${Math.random().toString(36).slice(2, 9)}`
const stat = (post) => ({ t: post.checklist?.length || 0, d: post.checklist?.filter((i) => i.done).length || 0 })

const Bar = ({ value, color }) => (
  <div className="pbar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="진행률" style={{ '--p': `${value}%`, ...(color ? { '--c': color } : {}) }}><i /></div>
)
const RoleTag = ({ role }) => <Tag tone={ROLE_TONE[role]}>{ROLE_LABEL[role]}</Tag>

function AvatarStack({ members, max = 4 }) {
  const list = [...members].sort((a, b) => ORDER[a.role] - ORDER[b.role])
  return (
    <span className="avatars" aria-label={`팀원 ${members.length}명`}>
      {list.slice(0, max).map((m) => <Avatar key={m.key} userId={m.userId} name={m.name} title={`${m.name} · ${ROLE_LABEL[m.role]}`} />)}
      {list.length > max && <span className="avatar avatar--more">+{list.length - max}</span>}
    </span>
  )
}

// GitHub 저장소 링크 (https://github.com/<owner>/<repo> 만 저장되므로 안전)
function RepoLink({ url }) {
  if (!url) return null
  return <a className="repo-link" href={url} target="_blank" rel="noopener noreferrer" title="GitHub 저장소 열기"><Icon name="github" size={18} /><span>{url.replace('https://github.com/', '')}</span><Icon name="ext" size={13} /></a>
}

// 체크리스트: onToggle 이 있으면 체크 가능(참여자), 없으면 읽기 전용
function Checklist({ items, onToggle }) {
  if (!items?.length) return null
  return (
    <ul className="chk">
      {items.map((it) => (
        <li key={it.id} className={it.done ? 'is-done' : ''}>
          {onToggle
            ? <label className="chk__row"><input type="checkbox" checked={it.done} onChange={() => onToggle(it)} /><span>{it.text}</span></label>
            : <span className="chk__row"><span className={`chk__box ${it.done ? 'is-on' : ''}`} aria-hidden="true">{it.done && <Icon name="check" size={12} />}</span><span className="sr-only">{it.done ? '완료: ' : '미완료: '}</span><span>{it.text}</span></span>}
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------- 공통 셸(하위 탭)
function Shell({ title, desc, children, hideCreate }) {
  return (
    <>
      <PageHead eyebrow="Project" title={title} action={!hideCreate && <Button variant="primary" to={`${P}/new`}><Icon name="plus" size={16} />프로젝트 만들기</Button>}>{desc}</PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-5)' }}>
        <nav className="subtabs" aria-label="프로젝트 하위 메뉴">
          <NavLink to={P} end>전체 프로젝트</NavLink>
          <NavLink to={`${P}/recruit`}>프로젝트 모집</NavLink>
          <NavLink to={`${P}/progress`}>주차별 진행 현황</NavLink>
        </nav>
        <div style={{ marginTop: 'var(--s-5)' }}>{children}</div>
      </div>
    </>
  )
}

function ProjectCard({ p, actions }) {
  const pm = p.members.find((m) => m.role === 'PM')
  const st = PROJECT_STATUS[p.status]
  return (
    <Card className={`pj-card ${p.status === 'done' ? 'is-ended' : ''}`}>
      <div className="row row--between">
        <div className="row row--wrap">
          <Tag tone={st.tone}>{st.label}</Tag>
          {p.recruiting && p.status !== 'done' && <Tag tone="accent">모집 중</Tag>}
          {p.myRole && <Tag tone={ROLE_TONE[p.myRole] || 'info'}>내 역할 · {ROLE_LABEL[p.myRole]}</Tag>}
        </div>
        {p.repoUrl && <a className="icon-btn pj-card__repo" href={p.repoUrl} target="_blank" rel="noopener noreferrer" aria-label={`${p.title} GitHub 저장소`} title={p.repoUrl.replace('https://github.com/', '')}><Icon name="github" size={18} /></a>}
      </div>
      <h3><Link to={`${P}/${p.id}`} className="pj-card__title">{p.title}</Link></h3>
      <p className="muted pj-card__sum">{p.summary || '소개가 없습니다.'}</p>
      <div className="row row--wrap">{p.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>
      <div className="stack" style={{ gap: 'var(--s-2)' }}>
        <div className="row row--between">
          <span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{p.postCount ? `W${p.lastWeek} 보고 · ${timeAgo(p.lastAt)}` : p.currentWeek ? `${p.currentWeek}/${p.weeks}주차 · 아직 보고서 없음` : '시작 전'}</span>
          <b className="mono">{p.percent}%</b>
        </div>
        <Bar value={p.percent} color={p.lastStatus ? PROGRESS_STATUS[p.lastStatus].color : undefined} />
      </div>
      <div className="row row--between pj-card__foot">
        <span className="row" style={{ gap: 'var(--s-2)' }}><AvatarStack members={p.members} /><span className="faint">PM {pm?.name || '-'} · {p.members.length}/{p.maxMembers}명</span></span>
        {actions && <span className="pj-card__actions">{actions}</span>}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- 전체 프로젝트 (진행 중 / 종료 분리)
export function ProjectList() {
  const [sp, setSp] = useSearchParams()
  const view = sp.get('view') === 'ended' ? 'ended' : 'active'
  const [q, setQ] = useState('')
  const { loading, data } = useAsync(() => api.projectList({ q }), [q])
  const active = (data || []).filter((p) => p.status !== 'done')
  const ended = (data || []).filter((p) => p.status === 'done')
  const rows = view === 'ended' ? ended : active
  return (
    <Shell title="프로젝트" desc="팀을 꾸려 함께 만들어 보세요. 생성과 모집은 누구나 자유롭게, 별도 허가 없이 할 수 있어요.">
      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="프로젝트 상태">
          <button role="tab" aria-selected={view === 'active'} onClick={() => setSp({})}>진행 중 <span className="seg__n">{active.length}</span></button>
          <button role="tab" aria-selected={view === 'ended'} onClick={() => setSp({ view: 'ended' })}>종료된 프로젝트 <span className="seg__n">{ended.length}</span></button>
        </div>
        <div className="grow"><SearchBox value={q} onChange={setQ} placeholder="프로젝트·태그 검색" /></div>
      </div>
      {loading && !data ? <div className="grid grid--3"><Skeleton h={280} /><Skeleton h={280} /><Skeleton h={280} /></div>
        : !rows.length ? (view === 'ended'
          ? <EmptyState icon="flag" title="종료된 프로젝트가 없습니다">프로젝트가 끝나면 상태를 '완료'로 바꿔 이곳에 보관해 보세요.</EmptyState>
          : <EmptyState icon="users" title="진행 중인 프로젝트가 없습니다" action={<Button variant="primary" to={`${P}/new`}>첫 프로젝트 만들기</Button>}>조건에 맞는 프로젝트가 없어요.</EmptyState>)
        : <div className="grid grid--3">{rows.map((p) => <ProjectCard key={p.id} p={p} />)}</div>}
    </Shell>
  )
}

// ---------------------------------------------------------------- 프로젝트 모집
function ApplyModal({ project, onClose, onDone }) {
  const toast = useToast()
  const [position, setPosition] = useState(project.lookingFor[0] || '')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await api.projectApply(project.id, { position, message }); toast('지원서를 보냈습니다. PM/PL 이 확인하면 알려드려요.'); onDone(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Modal title={`지원하기 · ${project.title}`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={go} disabled={busy || !message.trim()}>{busy ? '보내는 중…' : '지원서 보내기'}</Button></>}>
      <Field label="희망 포지션">
        {project.lookingFor.length ? <Select value={position} onChange={(e) => setPosition(e.target.value)}>{project.lookingFor.map((x) => <option key={x}>{x}</option>)}<option value="">기타 / 무관</option></Select> : <Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="예: 프론트엔드" maxLength={30} />}
      </Field>
      <Field label="지원 메시지" hint="자기소개, 가능한 시간, 하고 싶은 역할을 적어 주세요. (500자)"><Textarea value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} /></Field>
    </Modal>
  )
}

export function ProjectRecruit() {
  const { loading, data, reload } = useAsync(() => api.projectList({ recruiting: true }), [])
  const apps = useAsync(() => api.myApplications(), [])
  const all = useAsync(() => api.projectList(), [])
  const [target, setTarget] = useState(null)
  const appOf = (id) => (apps.data || []).find((a) => a.projectId === id && a.status === 'pending')
  const title = (id) => all.data?.find((p) => p.id === id)?.title || '프로젝트'
  const history = apps.data || []
  const act = (p) => {
    if (p.myRole) return <Tag tone={ROLE_TONE[p.myRole] || 'info'}>참여 중 · {ROLE_LABEL[p.myRole]}</Tag>
    if (appOf(p.id)) return <Tag tone="info">지원 완료 · 검토 대기</Tag>
    if (p.members.length >= p.maxMembers) return <Tag>정원 마감</Tag>
    return <Button size="sm" variant="primary" onClick={() => setTarget(p)}>지원하기</Button>
  }
  return (
    <Shell title="프로젝트 모집" desc="모집 중인 프로젝트를 둘러보고 지원하세요. PM/PL 이 지원서를 확인한 뒤 팀원으로 받아 줍니다.">
      {loading && !data ? <div className="grid grid--3"><Skeleton h={260} /><Skeleton h={260} /></div>
        : !data.length ? <EmptyState icon="users" title="모집 중인 프로젝트가 없습니다" action={<Button variant="primary" to={`${P}/new`}>직접 프로젝트 만들고 모집하기</Button>}>새 프로젝트를 만들면 바로 모집을 시작할 수 있어요. 운영진 허가는 필요 없습니다.</EmptyState>
        : (
          <div className="grid grid--3">{data.map((p) => (
            <div key={p.id} className="stack" style={{ gap: 'var(--s-2)' }}>
              <ProjectCard p={p} actions={act(p)} />
              <div className="pj-looking"><span className="faint">찾는 포지션</span>{p.lookingFor.length ? p.lookingFor.map((x) => <Tag key={x} tone="accent">{x}</Tag>) : <span className="faint">제한 없음</span>}<span className="faint mono" style={{ marginLeft: 'auto' }}>남은 자리 {Math.max(0, p.maxMembers - p.members.length)}</span></div>
            </div>))}</div>)}
      {history.length > 0 && (
        <section style={{ marginTop: 'var(--s-7)' }}>
          <h2 style={{ fontSize: 'var(--fs-xl)', marginBottom: 'var(--s-4)' }}>내 지원 현황</h2>
          <Table head={['프로젝트', '포지션', '지원일', '상태']}>{history.map((a) => (
            <tr key={a.id}><td><Link to={`${P}/${a.projectId}`}>{title(a.projectId)}</Link></td><td>{a.position || '-'}</td><td>{fmtDate(a.createdAt)}</td>
              <td><Tag tone={a.status === 'accepted' ? 'success' : a.status === 'rejected' ? 'danger' : 'info'}>{{ pending: '검토 중', accepted: '수락됨', rejected: '거절됨' }[a.status]}</Tag></td></tr>))}</Table>
        </section>)}
      {target && <ApplyModal project={target} onClose={() => setTarget(null)} onDone={() => { reload(); apps.reload() }} />}
    </Shell>
  )
}

// ---------------------------------------------------------------- 생성 / 수정 폼
// lockRecruit: PL 은 모집 설정(모집 여부·찾는 포지션·최대 인원)을 바꿀 수 없다 (PM 만)
function ProjectForm({ initial, onSubmit, busy, submitLabel, onCancel, lockRecruit }) {
  const [f, setF] = useState(() => ({
    title: initial?.title || '', summary: initial?.summary || '', desc: initial?.desc || '', tags: (initial?.tags || []).join(', '), lookingFor: (initial?.lookingFor || []).join(', '),
    weeks: initial?.weeks ?? 8, maxMembers: initial?.maxMembers ?? 5, startDate: (initial?.startDate || new Date().toISOString()).slice(0, 10), status: initial?.status || 'planning', recruiting: initial?.recruiting ?? true,
    repoUrl: initial?.repoUrl || '',
  }))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = (e) => { e.preventDefault(); onSubmit({ ...f, tags: split(f.tags), lookingFor: split(f.lookingFor), weeks: Number(f.weeks), maxMembers: Number(f.maxMembers) }) }
  return (
    <form className="stack" onSubmit={submit}>
      <Field label="프로젝트 이름"><Input required minLength={2} maxLength={60} value={f.title} onChange={set('title')} placeholder="예: CTF 워게임 서버" /></Field>
      <Field label="한 줄 소개" hint="목록 카드에 표시됩니다. (200자)"><Input maxLength={200} value={f.summary} onChange={set('summary')} /></Field>
      <Field label="GitHub 저장소" hint="https://github.com/소유자/저장소 형식. 프로젝트 상단에 링크로 표시됩니다."><Input type="url" value={f.repoUrl} onChange={set('repoUrl')} placeholder="https://github.com/MJSEC-MJU/my-project" /></Field>
      <Field label="상세 설명 (Markdown)"><Textarea style={{ minHeight: 160 }} value={f.desc} onChange={set('desc')} placeholder={'## 목표\n\n## 범위\n\n## 진행 방식'} /></Field>
      <div className="grid grid--2">
        <Field label="태그" hint="쉼표로 구분 (최대 6개)"><Input value={f.tags} onChange={set('tags')} placeholder="웹, React, CTF" /></Field>
        <Field label="찾는 포지션" hint={lockRecruit ? '모집 설정은 PM 만 바꿀 수 있어요' : '쉼표로 구분'}><Input value={f.lookingFor} onChange={set('lookingFor')} placeholder="프론트엔드, 디자인" disabled={lockRecruit} /></Field>
      </div>
      <div className="grid grid--3">
        <Field label="시작일"><Input type="date" required value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="총 주차"><Input type="number" min="1" max="52" required value={f.weeks} onChange={set('weeks')} /></Field>
        <Field label="최대 인원"><Input type="number" min="2" max="20" required value={f.maxMembers} onChange={set('maxMembers')} disabled={lockRecruit} /></Field>
      </div>
      <div className="grid grid--2">
        <Field label="상태" hint="'완료'로 바꾸면 종료된 프로젝트로 분리되고 모집이 닫힙니다."><Select value={f.status} onChange={set('status')}>{Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <label className="check" style={{ alignSelf: 'end', paddingBottom: 12 }}><input type="checkbox" checked={f.recruiting && f.status !== 'done'} onChange={set('recruiting')} disabled={lockRecruit || f.status === 'done'} />팀원 모집 중</label>
      </div>
      <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : submitLabel}</Button>{onCancel && <Button variant="ghost" onClick={onCancel}>취소</Button>}</div>
    </form>
  )
}

export function ProjectNew() {
  const nav = useNavigate(); const toast = useToast()
  const [busy, setBusy] = useState(false)
  const submit = async (payload) => {
    setBusy(true)
    try { const r = await api.projectCreate(payload); toast('프로젝트가 만들어졌어요. 당신이 PM 입니다.'); nav(`${P}/${r.id}`) }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Shell title="프로젝트 만들기" desc="별도 허가 없이 누구나 만들고 모집할 수 있어요. 만든 사람이 PM 이 됩니다." hideCreate>
      <div className="pj-narrow"><Card><ProjectForm onSubmit={submit} busy={busy} submitLabel="프로젝트 만들기" /></Card></div>
    </Shell>
  )
}

// ---------------------------------------------------------------- 주간 보고서 작성 모달
// 대시보드에 띄울 "요약 + 체크리스트" 와, 게시판 상세에서 읽는 "긴 줄글 본문"을 함께 작성한다.
function PostModal({ projects, project, post, onClose, onSaved }) {
  const toast = useToast()
  const list = projects || [project]
  const first = project || list[0]
  const [pid, setPid] = useState(post?.projectId || first?.id)
  const [f, setF] = useState(() => ({
    week: post?.week ?? Math.max(1, first?.currentWeek || 1), title: post?.title || '', summary: post?.summary || '', body: post?.body || '',
    percent: post?.percent ?? first?.percent ?? 0, status: post?.status || 'onTrack', images: post?.images || [],
  }))
  const [items, setItems] = useState(() => (post?.checklist?.length ? post.checklist.map((c) => ({ ...c })) : [{ id: rid(), text: '', done: false }]))
  const [busy, setBusy] = useState(false)
  const pick = (id) => { setPid(id); const t = list.find((p) => p.id === id); if (t && !post) setF((x) => ({ ...x, week: Math.max(1, t.currentWeek || 1), percent: t.percent })) }
  const setItem = (id, patch) => setItems((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const done = items.filter((c) => c.text.trim() && c.done).length
  const total = items.filter((c) => c.text.trim()).length
  const save = async () => {
    setBusy(true)
    try { await api.progressSave({ id: post?.id, projectId: pid, ...f, checklist: items, week: Number(f.week), percent: Number(f.percent) }); toast(post ? '수정되었습니다' : '보고서를 올렸습니다. 모든 부원이 볼 수 있어요.'); onSaved(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Modal wide title={post ? '주간 보고서 수정' : '주간 보고서 작성'} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={save} disabled={busy || !f.title.trim()}>{busy ? '저장 중…' : post ? '수정 저장' : '게시'}</Button></>}>
      {list.length > 1 && !post && <Field label="프로젝트"><Select value={pid} onChange={(e) => pick(e.target.value)}>{list.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select></Field>}
      <div className="grid grid--3">
        <Field label="주차"><Input type="number" min="1" max="52" value={f.week} onChange={(e) => setF({ ...f, week: e.target.value })} /></Field>
        <Field label="상태"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(PROGRESS_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label={`누적 진행률 ${f.percent}%`}><input type="range" min="0" max="100" step="1" value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} className="range" aria-label="진행률" /></Field>
      </div>
      <Field label="제목"><Input maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="예: 인증 / 점수판 구현" /></Field>

      <fieldset className="rpt-box">
        <legend>대시보드에 표시 <span className="faint">— 요약 + 체크리스트</span></legend>
        <Field label="한 줄 요약" hint="프로젝트 대시보드와 주차별 현황에 그대로 보입니다. (200자)"><Input maxLength={200} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} placeholder="이번 주 한 일을 한 줄로" /></Field>
        <div className="field">
          <span className="field__label">진행사항 체크리스트 <span className="faint mono">{done}/{total}</span></span>
          <ul className="chk-edit">
            {items.map((c) => (
              <li key={c.id}>
                <input type="checkbox" checked={c.done} onChange={(e) => setItem(c.id, { done: e.target.checked })} aria-label="완료 여부" />
                <input className="input" value={c.text} maxLength={100} onChange={(e) => setItem(c.id, { text: e.target.value })} placeholder="할 일 / 한 일"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const n = { id: rid(), text: '', done: false }; setItems((l) => { const i = l.findIndex((x) => x.id === c.id); return [...l.slice(0, i + 1), n, ...l.slice(i + 1)] }) } }} />
                <button type="button" className="icon-btn" onClick={() => setItems((l) => (l.length > 1 ? l.filter((x) => x.id !== c.id) : [{ id: rid(), text: '', done: false }]))} aria-label="항목 삭제"><Icon name="x" size={16} /></button>
              </li>))}
          </ul>
          <div><Button size="sm" variant="ghost" onClick={() => items.length < 20 && setItems((l) => [...l, { id: rid(), text: '', done: false }])}><Icon name="plus" size={14} />항목 추가</Button><span className="field__hint"> Enter 로 다음 항목을 추가해요 (최대 20개)</span></div>
        </div>
      </fieldset>

      <Field label="보고서 본문 (줄글 · Markdown, 선택)" hint="길게 서술하고 싶은 내용은 여기에 적어 주세요. 게시판의 보고서 상세에서 읽을 수 있어요."><Textarea style={{ minHeight: 220 }} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder={'## 이번 주\n\n## 막힌 점\n\n## 다음 주 계획'} /></Field>
      <div className="field"><span className="field__label">사진 첨부 (선택)</span><ImagePicker value={f.images || []} onChange={(images) => setF({ ...f, images })} /></div>
    </Modal>
  )
}

// 대시보드 카드: 요약 + 체크리스트 (본문은 상세에서)
function PostCard({ post, showProject, canEdit, canModerate, canToggle, count, onToggle, onEdit, onDelete, onCount }) {
  const [open, setOpen] = useState(false)
  const st = PROGRESS_STATUS[post.status]
  const c = stat(post)
  return (
    <Card className="pj-post">
      <div className="pj-post__head">
        <span className="wk__no">W{post.week}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3><Link to={`${P}/${post.projectId}/report/${post.id}`} className="pj-link">{post.title}</Link></h3>
          <div className="faint pj-post__meta">
            {showProject && <><Link to={`${P}/${post.projectId}`} className="pj-link">{post.projectTitle}</Link><span>·</span></>}
            <span><UserLink id={post.authorId} name={post.author} /></span><RoleTag role={post.authorRole} /><span>·</span><span>{timeAgo(post.createdAt)}{post.updatedAt && ' (수정됨)'}</span>
          </div>
        </div>
        <Tag tone={st.tone}>{st.label}</Tag>
      </div>
      {post.summary && <p className="pj-post__sum">{post.summary}</p>}
      {c.t > 0 && (
        <div className="stack" style={{ gap: 'var(--s-2)' }}>
          <div className="row row--between"><span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>체크리스트</span><span className="mono" style={{ fontSize: 'var(--fs-xs)' }}>{c.d}/{c.t} 완료</span></div>
          <Checklist items={post.checklist} onToggle={canToggle ? (it) => onToggle(post, it) : undefined} />
        </div>
      )}
      <div className="row"><Bar value={post.percent} color={st.color} /><b className="mono" style={{ minWidth: 44, textAlign: 'right' }}>{post.percent}%</b></div>
      <div className="row row--between row--wrap">
        <div className="row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="msg" size={14} />댓글 {count || 0}</button>
          <Button size="sm" variant="ghost" to={`${P}/${post.projectId}/report/${post.id}`}><Icon name="file" size={14} />{post.body ? '본문 보기' : '상세'}</Button>
        </div>
        {canEdit && <div className="row"><Button size="sm" variant="ghost" onClick={onEdit}><Icon name="edit" size={14} />수정</Button><Button size="sm" variant="ghost" onClick={onDelete}><Icon name="trash" size={14} />삭제</Button></div>}
      </div>
      {open && <Comments target={`progress:${post.id}`} compact canModerate={canModerate} onChange={onCount} />}
    </Card>
  )
}

// 게시판 형태: 보고서 목록 (제목·요약·작성자·상태·체크 진행·댓글·날짜) + 검색 + 페이지네이션
function ReportBoard({ posts, counts, projectId }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const SIZE = 10
  const rows = posts.filter((x) => `${x.title} ${x.summary || ''} ${x.author}`.toLowerCase().includes(q.toLowerCase()))
  const slice = rows.slice((page - 1) * SIZE, page * SIZE)
  return (
    <div className="stack">
      <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="제목·요약·작성자 검색" />
      {!rows.length ? <EmptyState icon="file" title={q ? '검색 결과가 없습니다' : '보고서가 없습니다'}>{q ? '다른 키워드로 검색해 보세요.' : '첫 주간 보고서를 올려 보세요.'}</EmptyState> : (
        <Table head={['주차', '제목', '작성자', '상태', '체크', '댓글', '작성일']}>{slice.map((x) => {
          const c = stat(x); const st = PROGRESS_STATUS[x.status]
          return (
            <tr key={x.id}>
              <td><span className="wk__no">W{x.week}</span></td>
              <td><Link className="pj-link" style={{ fontWeight: 600 }} to={`${P}/${projectId}/report/${x.id}`}>{x.title}</Link>{x.body && <span className="faint" title="본문 있음"> <Icon name="file" size={12} /></span>}{x.summary && <div className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{x.summary}</div>}</td>
              <td><UserLink id={x.authorId} name={x.author} /></td><td><Tag tone={st.tone}>{st.label}</Tag></td>
              <td className="mono">{c.t ? `${c.d}/${c.t}` : '-'}</td><td className="mono">{counts?.[`progress:${x.id}`] || 0}</td><td>{fmtDate(x.createdAt)}</td>
            </tr>)
        })}</Table>)}
      <Pagination page={page} total={rows.length} size={SIZE} onChange={setPage} />
    </div>
  )
}

// ---------------------------------------------------------------- 주차별 진행 현황 (모든 부원)
export function ProjectProgress() {
  const { user, role: siteRole } = useAuth()
  const toast = useToast()
  const [week, setWeek] = useState(0)
  const [scope, setScope] = useState('active')
  const matrix = useAsync(() => api.progressMatrix(), [])
  const feed = useAsync(() => api.progressFeed({ week }), [week])
  const counts = useAsync(() => api.commentCounts('progress:'), [])
  const projects = useAsync(() => api.projectList(), [])
  const [modal, setModal] = useState(null)
  const mine = (projects.data || []).filter((p) => p.myRole && p.status !== 'done')
  const roleOf = (pid) => projects.data?.find((p) => p.id === pid)?.myRole || null
  const reload = () => { matrix.reload(); feed.reload(); projects.reload() }
  const m = matrix.data
  const inScope = (status) => (scope === 'ended' ? status === 'done' : status !== 'done')
  const rows = m ? m.rows.filter((r) => inScope(r.status)) : []
  const posts = (feed.data || []).filter((x) => inScope(x.projectStatus))
  const weeks = m ? Array.from({ length: m.maxW }, (_, i) => i + 1) : []
  const del = async (post) => { if (confirm('이 보고서를 삭제할까요? 댓글도 함께 삭제됩니다.')) { try { await api.progressDelete(post.id); toast('삭제되었습니다'); reload() } catch (e) { toast(e.message, 'danger') } } }
  const toggle = async (post, it) => { try { await api.progressToggle(post.id, it.id); feed.reload() } catch (e) { toast(e.message, 'danger') } }
  return (
    <Shell title="주차별 진행 현황" desc="모든 프로젝트가 이번 주에 어디까지 왔는지 한눈에 보세요. 모든 부원이 열람하고 댓글을 남길 수 있어요." hideCreate>
      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="프로젝트 범위">
          <button role="tab" aria-selected={scope === 'active'} onClick={() => setScope('active')}>진행 중 프로젝트</button>
          <button role="tab" aria-selected={scope === 'ended'} onClick={() => setScope('ended')}>종료된 프로젝트</button>
        </div>
      </div>
      <section>
        <div className="row row--between row--wrap" style={{ marginBottom: 'var(--s-3)' }}>
          <h2 style={{ fontSize: 'var(--fs-xl)' }}>프로젝트 × 주차</h2>
          <div className="matrix-legend">{Object.values(PROGRESS_STATUS).map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}<span><i className="miss" />미작성</span></div>
        </div>
        {!m ? <Skeleton h={160} /> : !rows.length ? <EmptyState icon="flag" title={scope === 'ended' ? '종료된 프로젝트가 없습니다' : '진행 중인 프로젝트가 없습니다'} /> : (
          <div className="table-wrap"><table className="matrix">
            <thead><tr><th>프로젝트</th>{weeks.map((w) => <th key={w}>W{w}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <th scope="row"><Link to={`${P}/${r.id}`} className="pj-link">{r.title}</Link><div className="faint" style={{ fontSize: 'var(--fs-xs)', fontWeight: 400 }}>{r.status === 'done' ? '종료' : r.currentWeek ? `${r.currentWeek}/${r.weeks}주차` : '시작 전'}</div></th>
                {weeks.map((w) => {
                  const c = r.cells[w]
                  const cls = c ? 'has' : w > r.weeks ? 'na' : r.status !== 'done' && r.currentWeek && w <= r.currentWeek ? 'miss' : 'future'
                  return <td key={w}><button type="button" className={`mcell is-${cls}`} style={c ? { '--c': PROGRESS_STATUS[c.status].color } : undefined} title={c ? `${c.title} (${PROGRESS_STATUS[c.status].label})${c.t ? ` · 체크 ${c.d}/${c.t}` : ''}` : cls === 'miss' ? '아직 작성되지 않았어요' : ''} onClick={() => setWeek(w)} disabled={cls === 'na'}>{c ? `${c.percent}%` : cls === 'miss' ? '미작성' : '·'}</button></td>
                })}
              </tr>))}</tbody>
          </table></div>)}
      </section>

      <section style={{ marginTop: 'var(--s-7)' }}>
        <div className="row row--between row--wrap" style={{ marginBottom: 'var(--s-4)' }}>
          <h2 style={{ fontSize: 'var(--fs-xl)' }}>주간 보고서 {week ? `· W${week}` : '· 최신순'}</h2>
          {mine.length > 0 ? <Button variant="primary" onClick={() => setModal({})}><Icon name="plus" size={16} />보고서 작성</Button> : <span className="faint" style={{ fontSize: 'var(--fs-sm)' }}>진행 중인 프로젝트에 참여하면 여기서 보고서를 올릴 수 있어요.</span>}
        </div>
        <div className="row row--wrap" style={{ marginBottom: 'var(--s-4)' }}>
          <Tag active={!week} onClick={() => setWeek(0)}>전체</Tag>{weeks.map((w) => <Tag key={w} active={week === w} onClick={() => setWeek(w)}>W{w}</Tag>)}
        </div>
        {feed.loading && !feed.data ? <div className="stack"><Skeleton h={160} /><Skeleton h={160} /></div>
          : !posts.length ? <EmptyState icon="file" title="올라온 보고서가 없습니다">{week ? `W${week}에 올라온 보고서가 없어요.` : '프로젝트 참여자가 첫 보고서를 올려 보세요.'}</EmptyState>
          : <div className="stack">{posts.map((post) => {
            const pr = roleOf(post.projectId)
            return <PostCard key={post.id} post={post} showProject count={counts.data?.[`progress:${post.id}`]} onCount={counts.reload}
              canEdit={post.authorId === user.id || can('moderate', pr, siteRole)} canModerate={can('moderate', pr, siteRole)}
              canToggle={can('postProgress', pr, siteRole) && post.projectStatus !== 'done'} onToggle={toggle}
              onEdit={() => setModal({ post })} onDelete={() => del(post)} />
          })}</div>}
      </section>
      {modal && <PostModal projects={modal.post ? projects.data : mine} project={modal.post ? projects.data?.find((p) => p.id === modal.post.projectId) : undefined} post={modal.post} onClose={() => setModal(null)} onSaved={() => { reload(); counts.reload() }} />}
    </Shell>
  )
}

// ---------------------------------------------------------------- 보고서 상세 (게시판 글 보기: 요약·체크리스트·긴 본문·댓글)
export function ReportDetail() {
  const { id, postId } = useParams()
  const { user, role: siteRole } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const pj = useAsync(() => api.projectGet(id), [id])
  const rep = useAsync(() => api.progressGet(postId), [postId])
  const [modal, setModal] = useState(false)
  const p = pj.data; const r = rep.data
  if ((pj.loading && !p) || (rep.loading && !r)) return <div className="container section"><Skeleton h={40} w="50%" /><div style={{ height: 16 }} /><Skeleton h={240} /></div>
  if (!p || !r || r.projectId !== id) return <div className="container section"><EmptyState icon="file" title="보고서를 찾을 수 없습니다" action={<Button to={`${P}/${id}?tab=reports`}>목록으로</Button>}>삭제되었거나 존재하지 않는 보고서입니다.</EmptyState></div>
  const myRole = p.myRole
  const allow = (a) => can(a, myRole, siteRole)
  const ended = p.status === 'done'
  const st = PROGRESS_STATUS[r.status]
  const c = stat(r)
  const toggle = async (it) => { try { await api.progressToggle(r.id, it.id); rep.reload() } catch (e) { toast(e.message, 'danger') } }
  return (
    <div className="container section">
      <div className="crumbs"><Link to={P}>프로젝트</Link><span>/</span><Link to={`${P}/${p.id}`}>{p.title}</Link><span>/</span><span>주간 보고서</span></div>
      <article className="article">
        <div className="row row--wrap" style={{ marginBottom: 'var(--s-3)' }}><span className="wk__no">W{r.week}</span><Tag tone={st.tone}>{st.label}</Tag>{ended && <Tag>종료된 프로젝트</Tag>}</div>
        <h1>{r.title}</h1>
        <div className="meta"><span><UserLink id={r.authorId} name={r.author} /></span><RoleTag role={r.authorRole} /><span>{fmtDate(r.createdAt)}{r.updatedAt && ' (수정됨)'}</span><span>진행률 {r.percent}%</span></div>
        {r.summary && <div className="rpt-sum"><span className="eyebrow" style={{ marginBottom: 4 }}>요약</span><p>{r.summary}</p></div>}
        {c.t > 0 && (
          <section className="rpt-sec">
            <div className="row row--between"><h2>진행사항 체크리스트</h2><span className="mono faint">{c.d}/{c.t} 완료</span></div>
            <Bar value={Math.round((c.d / c.t) * 100)} />
            <Checklist items={r.checklist} onToggle={allow('postProgress') && !ended ? toggle : undefined} />
          </section>)}
        <section className="rpt-sec">
          <h2>보고서 본문</h2>
          {r.body ? <Markdown text={r.body} /> : <p className="faint">작성된 본문이 없습니다. 요약과 체크리스트만 등록된 보고서예요.</p>}
          <ImageGallery images={r.images} />
        </section>
        <div className="row row--between" style={{ marginTop: 'var(--s-6)' }}>
          <Button variant="outline" to={`${P}/${p.id}?tab=reports`}><Icon name="left" size={16} />보고서 목록</Button>
          {(r.authorId === user.id || allow('moderate')) && (
            <div className="row"><Button variant="ghost" onClick={() => setModal(true)}><Icon name="edit" size={14} />수정</Button>
              <Button variant="danger" onClick={async () => { if (confirm('이 보고서를 삭제할까요? 댓글도 함께 삭제됩니다.')) { try { await api.progressDelete(r.id); toast('삭제되었습니다'); nav(`${P}/${p.id}?tab=reports`) } catch (e) { toast(e.message, 'danger') } } }}><Icon name="trash" size={14} />삭제</Button></div>)}
        </div>
        <Comments target={`progress:${r.id}`} canModerate={allow('moderate')} />
      </article>
      {modal && <PostModal project={p} post={r} onClose={() => setModal(false)} onSaved={() => { rep.reload(); pj.reload() }} />}
    </div>
  )
}

// ---------------------------------------------------------------- 프로젝트 상세
function WeekChart({ p, posts }) {
  const maxW = Math.max(p.weeks, ...posts.map((x) => x.week))
  const latest = {}
  ;[...posts].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)).forEach((x) => { latest[x.week] = x })
  return (
    <div className="wkchart" role="img" aria-label="주차별 누적 진행률">
      {Array.from({ length: maxW }, (_, i) => i + 1).map((w) => {
        const x = latest[w]
        return (
          <div key={w} className={`wkchart__col ${w === p.currentWeek && p.status !== 'done' ? 'is-now' : ''}`} title={x ? `W${w} · ${x.percent}% · ${PROGRESS_STATUS[x.status].label}` : `W${w} · 기록 없음`}>
            <span className="wkchart__v mono">{x ? x.percent : ''}</span>
            <div className="wkchart__bar" style={{ '--h': x ? Math.max(x.percent, 3) : 3, '--c': x ? PROGRESS_STATUS[x.status].color : 'var(--border-strong)' }} data-empty={!x} />
            <span className="wkchart__l mono">W{w}</span>
          </div>
        )
      })}
    </div>
  )
}

function PermTable({ myRole }) {
  const ok = <span className="perm-yes" aria-label="가능"><Icon name="check" size={14} /></span>
  const no = <span className="perm-no" aria-label="불가">–</span>
  return (
    <div className="table-wrap"><table className="table perm-table">
      <thead><tr><th>기능</th><th className={myRole === 'PM' ? 'is-me' : ''}>PM</th><th className={myRole === 'PL' ? 'is-me' : ''}>PL</th><th className={myRole === 'MEMBER' ? 'is-me' : ''}>팀원</th><th>일반 부원</th></tr></thead>
      <tbody>
        {PERM_ROWS.map(([label, key]) => <tr key={key}><td>{label}</td>{['PM', 'PL', 'MEMBER'].map((r) => <td key={r}>{PERMS[r].includes(key) ? ok : no}</td>)}<td>{no}</td></tr>)}
        <tr><td>지원하기 (모집 중일 때)</td><td>{no}</td><td>{no}</td><td>{no}</td><td>{ok}</td></tr>
        <tr><td>열람 · 댓글 작성</td><td>{ok}</td><td>{ok}</td><td>{ok}</td><td>{ok}</td></tr>
      </tbody>
    </table></div>
  )
}

export function ProjectDetail() {
  const { id } = useParams()
  const { user, role: siteRole } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const [sp, setSp] = useSearchParams()
  const [rview, setRview] = useState('dashboard')
  const pj = useAsync(() => api.projectGet(id), [id])
  const posts = useAsync(() => api.progressList(id), [id])
  const counts = useAsync(() => api.commentCounts('progress:'), [id])
  const myApps = useAsync(() => api.myApplications(), [id])
  const [modal, setModal] = useState(null)
  const p = pj.data
  const myRole = p?.myRole || null
  const allow = (a) => can(a, myRole, siteRole)
  const canApplicants = !!p && allow('manageApplicants')
  const apps = useAsync(() => (canApplicants ? api.projectApplications(id) : Promise.resolve([])), [id, canApplicants])
  const reloadAll = () => { pj.reload(); posts.reload(); apps.reload(); myApps.reload() }
  const run = async (fn, okMsg) => { try { await fn(); if (okMsg) toast(okMsg); reloadAll() } catch (e) { toast(e.message, 'danger') } }

  if (pj.loading && !p) return <div className="container section"><Skeleton h={40} w="50%" /><div style={{ height: 16 }} /><Skeleton h={240} /></div>
  if (!p) return <div className="container section"><EmptyState icon="users" title="프로젝트를 찾을 수 없습니다" action={<Button to={P}>목록으로</Button>}>삭제되었거나 존재하지 않는 프로젝트입니다.</EmptyState></div>

  const ended = p.status === 'done'
  const canWrite = allow('postProgress') && !ended
  const tab = sp.get('tab') || 'overview'
  const st = PROJECT_STATUS[p.status]
  const pm = p.members.find((m) => m.role === 'PM')
  const applied = (myApps.data || []).find((a) => a.projectId === id && a.status === 'pending')
  const full = p.members.length >= p.maxMembers
  const TABS = [['overview', '대시보드'], ['reports', `주간 보고서 ${posts.data ? posts.data.length : ''}`.trim()], ['team', `팀원 ${p.members.length}`], ...(canApplicants ? [['applicants', `지원자${p.pending ? ` ${p.pending}` : ''}`]] : []), ['discuss', '토론']]
  const tabNow = TABS.some(([k]) => k === tab) ? tab : 'overview'
  const thisWeek = (posts.data || []).filter((x) => x.week === p.currentWeek)
  const needsPost = canWrite && p.status === 'active' && p.currentWeek > 0 && posts.data && !thisWeek.length
  const latest = posts.data?.[0]
  const team = [...p.members].sort((a, b) => ORDER[a.role] - ORDER[b.role])
  const toggle = (post, it) => run(() => api.progressToggle(post.id, it.id))

  return (
    <>
      <PageHead eyebrow={`Project${myRole ? ` · 내 역할 ${ROLE_LABEL[myRole]}` : ''}`} title={p.title}
        action={<div className="row row--wrap">
          {allow('editInfo') && <Button variant="outline" onClick={() => setModal('edit')}><Icon name="edit" size={14} />수정</Button>}
          {myRole && myRole !== 'PM' && <Button variant="ghost" onClick={() => confirm('프로젝트에서 탈퇴할까요?') && run(async () => { await api.projectLeave(id) }, '탈퇴했습니다')}>탈퇴</Button>}
          {allow('delete') && <Button variant="danger" onClick={async () => { if (confirm('프로젝트를 삭제할까요? 보고서·댓글·지원서가 모두 삭제됩니다.')) { try { await api.projectDelete(id); toast('삭제되었습니다'); nav(P) } catch (e) { toast(e.message, 'danger') } } }}><Icon name="trash" size={14} />삭제</Button>}
        </div>}>
        {p.summary}
      </PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-5)' }}>
        {/* 상단: 팀 멤버 + GitHub 저장소 */}
        <div className="pj-top">
          <div className="pj-team" aria-label="팀 멤버">
            <span className="pj-team__label">TEAM</span>
            <ul>{team.map((m) => <li key={m.key} className="pj-team__m" title={`${m.name} · ${ROLE_LABEL[m.role]}`}><UserAvatar id={m.userId} name={m.name} /><span className="pj-team__n"><UserLink id={m.userId} name={m.name} /></span><RoleTag role={m.role} /></li>)}</ul>
          </div>
          <div className="pj-top__right">
            {p.repoUrl ? <RepoLink url={p.repoUrl} /> : allow('editInfo') && <button type="button" className="repo-link repo-link--empty" onClick={() => setModal('edit')}><Icon name="github" size={18} /><span>GitHub 저장소 연결</span></button>}
          </div>
        </div>
        <div className="row row--wrap" style={{ marginBottom: 'var(--s-4)' }}>
          <Tag tone={st.tone}>{st.label}</Tag>{p.recruiting && !ended && <Tag tone="accent">모집 중</Tag>}{p.tags.map((t) => <Tag key={t}>{t}</Tag>)}
        </div>
        {ended && <div className="alert alert--info" style={{ marginBottom: 'var(--s-4)' }}>종료된 프로젝트입니다. 보고서와 댓글은 그대로 열람할 수 있지만, 새 보고서는 올릴 수 없어요.</div>}
        {needsPost && <div className="alert alert--info" style={{ marginBottom: 'var(--s-4)' }}>W{p.currentWeek} 주간 보고서가 아직 없어요. <button className="pj-linkbtn" onClick={() => setModal({ new: true })}>지금 작성하기</button></div>}
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tabNow === k} onClick={() => setSp(k === 'overview' ? {} : { tab: k })}>{l}</button>)}</div>

        {tabNow === 'overview' && (
          <div className="two-col">
            <div className="stack">
              <section>
                <div className="row row--between" style={{ marginBottom: 'var(--s-3)' }}><h3>최신 보고서</h3>{latest && <Link to={`${P}/${p.id}/report/${latest.id}`} className="pj-link faint" style={{ fontSize: 'var(--fs-sm)' }}>{latest.body ? '본문 보기' : '상세'} →</Link>}</div>
                {!posts.data ? <Skeleton h={160} /> : !latest ? <EmptyState icon="file" title="아직 보고서가 없습니다" action={canWrite && <Button variant="primary" onClick={() => setModal({ new: true })}>첫 보고서 작성</Button>}>주차별 요약과 체크리스트가 이곳 대시보드에 모입니다.</EmptyState>
                  : <Card className="stack"><div className="row row--between"><div className="row"><span className="wk__no">W{latest.week}</span><b>{latest.title}</b></div><Tag tone={PROGRESS_STATUS[latest.status].tone}>{PROGRESS_STATUS[latest.status].label}</Tag></div>
                    {latest.summary && <p className="pj-post__sum">{latest.summary}</p>}
                    {stat(latest).t > 0 && <><div className="row row--between"><span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>체크리스트</span><span className="mono" style={{ fontSize: 'var(--fs-xs)' }}>{stat(latest).d}/{stat(latest).t} 완료</span></div><Checklist items={latest.checklist} onToggle={canWrite ? (it) => toggle(latest, it) : undefined} /></>}
                  </Card>}
              </section>
              <section><h3 style={{ marginBottom: 'var(--s-3)' }}>주차별 진행</h3><Card>{posts.data ? <WeekChart p={p} posts={posts.data} /> : <Skeleton h={140} />}</Card></section>
              <Card>{p.desc ? <Markdown text={p.desc} /> : <p className="faint">상세 설명이 없습니다.</p>}</Card>
            </div>
            <aside className="stack">
              <Card>
                <div className="row row--between"><h3>전체 진행률</h3><b className="mono" style={{ fontSize: 'var(--fs-xl)', color: 'var(--accent)' }}>{p.percent}%</b></div>
                <div style={{ margin: 'var(--s-3) 0' }}><Bar value={p.percent} color={p.lastStatus ? PROGRESS_STATUS[p.lastStatus].color : undefined} /></div>
                <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)', gap: 'var(--s-2)' }}>
                  <div className="row row--between"><dt className="muted">PM</dt><dd style={{ margin: 0 }}>{pm?.name}</dd></div>
                  <div className="row row--between"><dt className="muted">시작일</dt><dd style={{ margin: 0 }} className="mono">{fmtDate(p.startDate)}</dd></div>
                  <div className="row row--between"><dt className="muted">현재 주차</dt><dd style={{ margin: 0 }} className="mono">{ended ? '종료' : p.currentWeek ? `${p.currentWeek} / ${p.weeks}` : `시작 전 / ${p.weeks}`}</dd></div>
                  <div className="row row--between"><dt className="muted">인원</dt><dd style={{ margin: 0 }} className="mono">{p.members.length} / {p.maxMembers}</dd></div>
                </dl>
              </Card>
              <Card>
                <h3 style={{ marginBottom: 'var(--s-3)' }}>팀원 모집</h3>
                {p.recruiting && !ended ? (
                  <div className="stack" style={{ gap: 'var(--s-3)' }}>
                    <div className="row row--wrap">{p.lookingFor.length ? p.lookingFor.map((x) => <Tag key={x} tone="accent">{x}</Tag>) : <span className="faint">포지션 제한 없음</span>}</div>
                    {myRole ? <Tag tone="info">참여 중</Tag> : applied ? <Tag tone="info">지원 완료 · 검토 대기</Tag> : full ? <Tag>정원 마감</Tag> : <Button variant="primary" block onClick={() => setModal('apply')}>지원하기</Button>}
                  </div>
                ) : <p className="faint" style={{ fontSize: 'var(--fs-sm)' }}>{ended ? '종료된 프로젝트는 모집하지 않습니다.' : '현재 모집하지 않습니다.'}</p>}
                {allow('manageRecruit') && !ended && <Button size="sm" variant="outline" block style={{ marginTop: 'var(--s-3)' }} onClick={() => run(() => api.projectUpdate(id, { recruiting: !p.recruiting }), p.recruiting ? '모집을 마감했습니다' : '모집을 시작했습니다')}>{p.recruiting ? '모집 마감하기' : '모집 시작하기'}</Button>}
                {myRole === 'PL' && !ended && <p className="faint" style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--s-3)' }}>모집 열기·닫기는 PM 만 할 수 있어요. 지원서 수락은 지원자 탭에서 할 수 있습니다.</p>}
              </Card>
            </aside>
          </div>)}

        {tabNow === 'reports' && (
          <div className="stack">
            <div className="row row--between row--wrap">
              <div className="seg" role="tablist" aria-label="보고서 보기 방식">
                <button role="tab" aria-selected={rview === 'dashboard'} onClick={() => setRview('dashboard')}>대시보드 (요약·체크리스트)</button>
                <button role="tab" aria-selected={rview === 'board'} onClick={() => setRview('board')}>게시판 (목록·본문)</button>
              </div>
              {canWrite ? <Button variant="primary" onClick={() => setModal({ new: true })}><Icon name="plus" size={16} />보고서 작성</Button> : <Tag><Icon name="lock" size={12} />{ended ? '종료된 프로젝트' : '작성은 참여자만'}</Tag>}
            </div>
            {!posts.data ? <Skeleton h={160} /> : !posts.data.length ? <EmptyState icon="file" title="아직 보고서가 없습니다">첫 주차 보고서를 올려 보세요.</EmptyState>
              : rview === 'board' ? <ReportBoard posts={posts.data} counts={counts.data} projectId={id} />
              : posts.data.map((post) => <PostCard key={post.id} post={post} count={counts.data?.[`progress:${post.id}`]} onCount={counts.reload}
                canEdit={post.authorId === user.id || allow('moderate')} canModerate={allow('moderate')} canToggle={canWrite} onToggle={toggle}
                onEdit={() => setModal({ post })} onDelete={async () => { if (confirm('이 보고서를 삭제할까요?')) run(() => api.progressDelete(post.id), '삭제되었습니다') }} />)}
          </div>)}

        {tabNow === 'team' && (
          <div className="stack">
            <div className="grid grid--3">{team.map((m) => (
              <Card key={m.key} className="member-card">
                <div className="row"><UserAvatar id={m.userId} name={m.name} size={40} /><div style={{ flex: 1, minWidth: 0 }}><b><UserLink id={m.userId} name={m.name} /></b>{m.userId === user.id && <span className="faint"> (나)</span>}<div><RoleTag role={m.role} /></div></div></div>
                {(allow('setRoles') || allow('removeMember')) && (
                  <div className="row" style={{ marginTop: 'var(--s-3)' }}>
                    {allow('setRoles') && <Select value={m.role} aria-label={`${m.name} 역할`} onChange={(e) => run(() => api.projectSetRole(id, m.key, e.target.value), '역할을 변경했습니다')} style={{ height: 36 }}>
                      <option value="PM">PM (위임)</option><option value="PL">PL</option><option value="MEMBER">팀원</option>
                    </Select>}
                    {m.role !== 'PM' && allow('removeMember') && <Button size="sm" variant="danger" onClick={() => confirm(`${m.name} 님을 방출할까요?`) && run(() => api.projectRemoveMember(id, m.key), '방출했습니다')}>방출</Button>}
                  </div>)}
              </Card>))}</div>
            <section>
              <h3 style={{ marginBottom: 'var(--s-3)' }}>역할과 권한</h3>
              <div className="grid grid--3" style={{ marginBottom: 'var(--s-4)' }}>{Object.keys(ROLE_LABEL).map((r) => <Card key={r} className="card--flat"><RoleTag role={r} /><p className="muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 8 }}>{ROLE_DESC[r]}</p></Card>)}</div>
              <PermTable myRole={myRole} />
            </section>
          </div>)}

        {tabNow === 'applicants' && canApplicants && (
          <div className="stack">
            {!apps.data ? <Skeleton h={120} /> : !apps.data.length ? <EmptyState icon="inbox" title="받은 지원서가 없습니다">모집을 열어 두면 지원서가 여기에 도착해요.</EmptyState>
              : apps.data.map((a) => (
                <Card key={a.id} className="stack" style={{ gap: 'var(--s-3)' }}>
                  <div className="row row--between row--wrap"><div className="row"><UserAvatar id={a.userId} name={a.name} /><b><UserLink id={a.userId} name={a.name} /></b>{a.position && <Tag tone="accent">{a.position}</Tag>}<span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{timeAgo(a.createdAt)}</span></div>
                    {a.status === 'pending' ? <div className="row"><Button size="sm" variant="primary" disabled={full} onClick={() => run(() => api.projectDecide(a.id, 'accepted'), '팀원으로 받았습니다')}>수락</Button><Button size="sm" variant="ghost" onClick={() => run(() => api.projectDecide(a.id, 'rejected'), '거절했습니다')}>거절</Button></div>
                      : <Tag tone={a.status === 'accepted' ? 'success' : 'danger'}>{a.status === 'accepted' ? '수락됨' : '거절됨'}</Tag>}</div>
                  <p className="muted" style={{ fontSize: 'var(--fs-sm)', whiteSpace: 'pre-wrap' }}>{a.message}</p>
                </Card>))}
          </div>)}

        {tabNow === 'discuss' && <div style={{ maxWidth: 780 }}><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>프로젝트에 대한 질문과 응원을 남겨 보세요. 모든 부원이 댓글을 쓸 수 있어요.</p><Comments target={`project:${id}`} canModerate={allow('moderate')} /></div>}
      </div>

      {modal === 'edit' && <Modal wide title="프로젝트 수정" onClose={() => setModal(null)}><ProjectForm initial={p} submitLabel="저장" lockRecruit={!allow('manageRecruit')} onCancel={() => setModal(null)} onSubmit={(d) => run(async () => { await api.projectUpdate(id, d); setModal(null) }, '저장되었습니다')} /></Modal>}
      {modal === 'apply' && <ApplyModal project={p} onClose={() => setModal(null)} onDone={reloadAll} />}
      {modal && modal !== 'edit' && modal !== 'apply' && <PostModal project={p} post={modal.post} onClose={() => setModal(null)} onSaved={() => { reloadAll(); counts.reload() }} />}
    </>
  )
}
