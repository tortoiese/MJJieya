import { useState } from 'react'
import { UserLink } from '../components/Profile.jsx'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import Comments from '../components/Comments.jsx'
import { LMS_BASE } from '../config/nav.js'
import { WG_CATEGORIES, WG_DIFFICULTY, WG_MAX_FILES, WG_MAX_LINKS, WG_POINTS } from '../config/wargame.js'
import { ACCEPT, validateFile } from '../lib/upload.js'
import { Button, Card, EmptyState, Field, Icon, Input, Markdown, PageHead, SearchBox, Select, Skeleton, Table, Tag, Textarea, fmtSize, timeAgo, useAsync, useToast } from '../components/ui/index.jsx'

const W = `${LMS_BASE}/wargame`

function Shell({ title = 'WARGAME', desc, children, hideCreate }) {
  return (
    <>
      <PageHead eyebrow="Wargame" title={title} action={!hideCreate && <Button variant="primary" to={`${W}/new`}><Icon name="plus" size={16} />문제 올리기</Button>}>
        {desc || '부원이 직접 출제한 문제를 풀어 보세요. 인스턴스 없이 출제자가 올린 링크로 접속하고, 찾은 플래그만 제출합니다.'}
      </PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-5)' }}>
        <nav className="subtabs" aria-label="워게임 하위 메뉴">
          <NavLink to={W} end>문제</NavLink>
          <NavLink to={`${W}/scoreboard`}>스코어보드</NavLink>
          <NavLink to={`${W}/new`}>문제 올리기</NavLink>
        </nav>
        <div style={{ marginTop: 'var(--s-5)' }}>{children}</div>
      </div>
    </>
  )
}

const DiffTag = ({ d }) => <Tag tone={WG_DIFFICULTY[d].tone}>{WG_DIFFICULTY[d].label}</Tag>

// ---------------------------------------------------------------- 문제 목록
export function WargameList() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [diff, setDiff] = useState('')
  const [state, setState] = useState('')
  const { loading, data } = useAsync(() => api.wargameList(), [])
  const board = useAsync(() => api.wargameScoreboard(), [])
  const me = (board.data || []).find((r) => r.userId === user.id)
  const rows = (data || []).filter((c) => (!cat || c.category === cat) && (!diff || c.difficulty === diff)
    && (!state || (state === 'solved' ? c.solved : state === 'unsolved' ? !c.solved && !c.mine : c.mine))
    && (!q || `${c.title} ${c.desc}`.toLowerCase().includes(q.toLowerCase())))
  const solvedN = (data || []).filter((c) => c.solved).length
  return (
    <Shell>
      <div className="grid grid--3 wg-stats">
        <Card className="wg-stat"><span className="faint">내 점수</span><b className="mono">{me?.points ?? 0}</b></Card>
        <Card className="wg-stat"><span className="faint">푼 문제</span><b className="mono">{solvedN}<small> / {(data || []).filter((c) => !c.mine).length}</small></b></Card>
        <Card className="wg-stat"><span className="faint">내 순위</span><b className="mono">{me ? `#${me.rank}` : '-'}</b></Card>
      </div>
      <div className="toolbar" style={{ marginTop: 'var(--s-5)' }}>
        <div className="grow"><SearchBox value={q} onChange={setQ} placeholder="문제 이름·설명 검색" /></div>
        <div style={{ width: 140 }}><Select value={diff} onChange={(e) => setDiff(e.target.value)} aria-label="난이도"><option value="">전체 난이도</option>{Object.entries(WG_DIFFICULTY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
        <div style={{ width: 150 }}><Select value={state} onChange={(e) => setState(e.target.value)} aria-label="상태"><option value="">전체 문제</option><option value="unsolved">안 푼 문제</option><option value="solved">푼 문제</option><option value="mine">내가 낸 문제</option></Select></div>
      </div>
      <div className="row row--wrap" style={{ marginBottom: 'var(--s-5)' }}>
        <Tag active={!cat} onClick={() => setCat('')}>전체</Tag>{Object.entries(WG_CATEGORIES).map(([k, v]) => <Tag key={k} active={cat === k} onClick={() => setCat(cat === k ? '' : k)}>{v}</Tag>)}
      </div>
      {loading && !data ? <div className="grid grid--3"><Skeleton h={190} /><Skeleton h={190} /><Skeleton h={190} /></div>
        : !rows.length ? <EmptyState icon="flag" title="조건에 맞는 문제가 없습니다" action={<Button variant="primary" to={`${W}/new`}>직접 문제 올리기</Button>}>필터를 바꾸거나 첫 문제를 출제해 보세요.</EmptyState>
        : (
          <div className="grid grid--3">{rows.map((c) => (
            <Card key={c.id} className={`wg-card ${c.solved ? 'is-solved' : ''}`}>
              <div className="row row--between">
                <div className="row row--wrap"><Tag tone="accent">{WG_CATEGORIES[c.category]}</Tag><DiffTag d={c.difficulty} /></div>
                {c.solved && <span className="wg-card__ok" title="풀었어요"><Icon name="check" size={14} />SOLVED</span>}
                {c.mine && <Tag tone="info">내 문제</Tag>}
              </div>
              <h3><Link to={`${W}/${c.id}`} className="wg-card__title">{c.title}</Link></h3>
              <div className="row row--between wg-card__foot">
                <span className="faint">{c.author} · {c.solveCount}명 해결{c.firstBlood && ` · 🩸 ${c.firstBlood}`}</span>
                <b className="mono wg-card__pts">{c.points}</b>
              </div>
            </Card>))}</div>)}
    </Shell>
  )
}

// ---------------------------------------------------------------- 스코어보드
export function WargameScoreboard() {
  const { user } = useAuth()
  const { loading, data } = useAsync(() => api.wargameScoreboard(), [])
  return (
    <Shell title="스코어보드" desc="문제를 풀어 점수를 쌓아 보세요. 동점이면 먼저 도달한 사람이 앞섭니다." hideCreate>
      {loading && !data ? <Skeleton h={200} /> : !data.length ? <EmptyState icon="trophy" title="아직 푼 사람이 없습니다">첫 번째 해결자가 되어 보세요.</EmptyState> : (
        <Table head={['순위', '이름', '해결', '점수', '마지막 해결']}>{data.map((r) => (
          <tr key={r.userId} className={r.userId === user.id ? 'is-me' : ''}>
            <td><span className={`rank rank--${r.rank <= 3 ? r.rank : 'n'}`}>{r.rank}</span></td>
            <td><b><UserLink id={r.userId} name={r.name} /></b>{r.userId === user.id && <span className="faint"> (나)</span>}</td>
            <td className="mono">{r.solves}</td><td className="mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>{r.points}</td><td className="faint">{timeAgo(r.last)}</td>
          </tr>))}</Table>)}
    </Shell>
  )
}

// ---------------------------------------------------------------- 문제 올리기 / 수정 폼
function WargameForm({ initial, onSubmit, busy, submitLabel, editing }) {
  const toast = useToast()
  const [f, setF] = useState(() => ({
    title: initial?.title || '', category: initial?.category || 'web', difficulty: initial?.difficulty || 'easy', points: initial?.points ?? WG_DIFFICULTY.easy.points,
    desc: initial?.desc || '', connInfo: initial?.connInfo || '', hint: initial?.hint || '', flagFormat: initial?.flagFormat || 'MJSEC{...}', flag: '',
  }))
  const [links, setLinks] = useState(() => (initial?.links?.length ? initial.links.map((l) => ({ ...l })) : [{ label: '', url: '' }]))
  const [files, setFiles] = useState(() => (initial?.files || []).map((x) => ({ ...x })))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const pickDiff = (e) => { const d = e.target.value; setF((x) => ({ ...x, difficulty: d, points: WG_DIFFICULTY[d].points })) }
  const attach = (file) => {
    if (!file) return
    if (files.length >= WG_MAX_FILES) return toast(`첨부 파일은 ${WG_MAX_FILES}개까지입니다`, 'danger')
    const bad = validateFile(file); if (bad) return toast(bad, 'danger')
    setFiles((l) => [...l, { name: file.name, size: file.size }])
  }
  const submit = (e) => { e.preventDefault(); onSubmit({ ...f, points: Number(f.points), links, files }) }
  return (
    <form className="stack" onSubmit={submit}>
      <Field label="문제 이름"><Input required minLength={2} maxLength={60} value={f.title} onChange={set('title')} placeholder="예: Cookie Monster" /></Field>
      <div className="grid grid--3">
        <Field label="분류"><Select value={f.category} onChange={set('category')}>{Object.entries(WG_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="난이도"><Select value={f.difficulty} onChange={pickDiff}>{Object.entries(WG_DIFFICULTY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="점수" hint={`${WG_POINTS.min}~${WG_POINTS.max}`}><Input type="number" min={WG_POINTS.min} max={WG_POINTS.max} required value={f.points} onChange={set('points')} /></Field>
      </div>
      <Field label="문제 설명 (Markdown)"><Textarea required style={{ minHeight: 160 }} value={f.desc} onChange={set('desc')} placeholder={'어떤 문제인지, 목표가 무엇인지 적어 주세요.\n\n풀이/플래그는 적지 마세요!'} /></Field>

      <fieldset className="rpt-box">
        <legend>접속 정보 <span className="faint">— 인스턴스는 만들어 주지 않아요. 직접 띄운 서버의 링크를 붙여 넣으세요</span></legend>
        <div className="field">
          <span className="field__label">문제 링크 (http/https, 최대 {WG_MAX_LINKS}개)</span>
          {links.map((l, i) => (
            <div key={i} className="wkedit__row" style={{ marginBottom: 'var(--s-2)' }}>
              <Input placeholder="이름 (예: 문제 서버)" value={l.label} maxLength={30} onChange={(e) => setLinks((x) => x.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))} aria-label="링크 이름" />
              <Input type="url" placeholder="https://" value={l.url} onChange={(e) => setLinks((x) => x.map((y, k) => (k === i ? { ...y, url: e.target.value } : y)))} aria-label="링크 주소" />
              <button type="button" className="icon-btn" onClick={() => setLinks((x) => (x.length > 1 ? x.filter((_, k) => k !== i) : [{ label: '', url: '' }]))} aria-label="링크 삭제"><Icon name="x" size={16} /></button>
            </div>))}
          {links.length < WG_MAX_LINKS && <div><Button size="sm" variant="ghost" onClick={() => setLinks((x) => [...x, { label: '', url: '' }])}><Icon name="plus" size={14} />링크 추가</Button></div>}
        </div>
        <Field label="접속 정보 (선택)" hint="예: nc pwn.example.com 31337 — 클릭되지 않는 텍스트로 표시됩니다."><Input className="input mono" maxLength={200} value={f.connInfo} onChange={set('connInfo')} placeholder="nc host port" /></Field>
        <div className="field">
          <span className="field__label">문제 파일 (최대 {WG_MAX_FILES}개)</span>
          <div className="wk__files" style={{ marginTop: 0 }}>
            {files.map((x, i) => <span key={i} className="tag"><Icon name="clip" size={12} />{x.name} · {fmtSize(x.size)}<button type="button" className="cmt__del" style={{ marginLeft: 2, padding: 0 }} onClick={() => setFiles((l) => l.filter((_, k) => k !== i))} aria-label="파일 삭제"><Icon name="x" size={12} /></button></span>)}
            <label className="btn btn--ghost btn--sm"><Icon name="clip" size={14} />파일 첨부<input type="file" accept={ACCEPT} hidden onChange={(e) => { attach(e.target.files[0]); e.target.value = '' }} /></label>
          </div>
          <span className="field__hint">PDF · PPTX · MD · ZIP · 이미지만 가능해요. 바이너리는 zip 으로 압축해 주세요. (최대 20MB)</span>
        </div>
      </fieldset>

      <fieldset className="rpt-box">
        <legend>플래그 <span className="faint">— 서버에는 해시로만 저장되고, 누구에게도(출제자 본인에게도) 다시 보여 주지 않아요</span></legend>
        <div className="grid grid--2">
          <Field label={editing ? '새 플래그 (바꿀 때만 입력)' : '플래그'} hint={editing ? '비워 두면 기존 플래그를 유지합니다.' : '4~100자. 앞뒤 공백은 제거됩니다. 대소문자를 구분합니다.'}><Input className="input mono" required={!editing} minLength={4} maxLength={100} autoComplete="off" value={f.flag} onChange={set('flag')} placeholder="MJSEC{...}" /></Field>
          <Field label="플래그 형식 안내" hint="참가자에게 보여 줄 형식"><Input maxLength={40} value={f.flagFormat} onChange={set('flagFormat')} /></Field>
        </div>
        <Field label="힌트 (선택)"><Textarea style={{ minHeight: 70 }} maxLength={500} value={f.hint} onChange={set('hint')} /></Field>
      </fieldset>
      <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : submitLabel}</Button></div>
    </form>
  )
}

export function WargameNew() {
  const nav = useNavigate(); const toast = useToast()
  const [busy, setBusy] = useState(false)
  const submit = async (d) => {
    setBusy(true)
    try { const r = await api.wargameCreate(d); toast('문제를 올렸습니다. 이제 모두가 풀 수 있어요.'); nav(`${W}/${r.id}`) }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Shell title="문제 올리기" desc="직접 만든 문제를 올려 보세요. 운영진 승인 없이 바로 공개됩니다." hideCreate>
      <div className="pj-narrow"><Card><WargameForm onSubmit={submit} busy={busy} submitLabel="문제 올리기" /></Card></div>
    </Shell>
  )
}

export function WargameEdit() {
  const { id } = useParams()
  const nav = useNavigate(); const toast = useToast()
  const { loading, data } = useAsync(() => api.wargameGet(id), [id])
  const [busy, setBusy] = useState(false)
  const submit = async (d) => {
    setBusy(true)
    try { await api.wargameUpdate(id, d); toast('저장되었습니다'); nav(`${W}/${id}`) }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Shell title="문제 수정" hideCreate>
      <div className="pj-narrow">{loading && !data ? <Skeleton h={300} /> : !data || !(data.mine || false) ? <EmptyState icon="lock" title="수정할 수 없습니다">출제자(또는 운영진)만 수정할 수 있어요.</EmptyState> : <Card><WargameForm initial={data} editing onSubmit={submit} busy={busy} submitLabel="저장" /></Card>}</div>
    </Shell>
  )
}

// ---------------------------------------------------------------- 문제 상세 + 플래그 제출
export function WargameDetail() {
  const { id } = useParams()
  const { user, role } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const { loading, data: c, reload } = useAsync(() => api.wargameGet(id), [id])
  const [flag, setFlag] = useState('')
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  if (loading && !c) return <div className="container section"><Skeleton h={40} w="50%" /><div style={{ height: 16 }} /><Skeleton h={260} /></div>
  if (!c) return <div className="container section"><EmptyState icon="flag" title="문제를 찾을 수 없습니다" action={<Button to={W}>목록으로</Button>}>삭제되었거나 존재하지 않는 문제입니다.</EmptyState></div>
  const canManage = c.mine || role === 'admin'
  const submit = async (e) => {
    e.preventDefault(); if (!flag.trim()) return
    setBusy(true); setRes(null)
    try { const r = await api.wargameSubmit(id, flag); setRes(r); if (r.correct) { setFlag(''); reload() } }
    catch (err) { setRes({ error: err.message }) } finally { setBusy(false) }
  }
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('복사했습니다') } catch { toast('복사할 수 없습니다', 'danger') } }
  return (
    <div className="container section">
      <div className="crumbs"><Link to={W}>WARGAME</Link><span>/</span><span>{c.title}</span></div>
      <div className="two-col">
        <div className="stack">
          <Card className="stack">
            <div className="row row--between row--wrap">
              <div className="row row--wrap"><Tag tone="accent">{WG_CATEGORIES[c.category]}</Tag><DiffTag d={c.difficulty} />{c.solved && <span className="wg-card__ok"><Icon name="check" size={14} />SOLVED</span>}</div>
              <b className="mono wg-card__pts" style={{ fontSize: 'var(--fs-2xl)' }}>{c.points}<small> pts</small></b>
            </div>
            <h1 style={{ fontSize: 'var(--fs-2xl)' }}>{c.title}</h1>
            <div className="faint" style={{ fontSize: 'var(--fs-sm)' }}>출제 <UserLink id={c.authorId} name={c.author} /> · {timeAgo(c.createdAt)} · {c.solveCount}명 해결</div>
            <Markdown text={c.desc} />
            {(c.links.length > 0 || c.connInfo || c.files.length > 0) && (
              <div className="wg-conn">
                {c.links.map((l, i) => <a key={i} className="btn btn--outline" href={l.url} target="_blank" rel="noopener noreferrer"><Icon name="ext" size={14} />{l.label || '문제 서버'}</a>)}
                {c.connInfo && <button type="button" className="wg-conn__cmd mono" onClick={() => copy(c.connInfo)} title="클릭해서 복사"><span>{c.connInfo}</span><Icon name="copy" size={14} /></button>}
                {c.files.map((f, i) => <button key={i} type="button" className="tag" onClick={() => toast('로컬 mock: 실제 서버에서는 권한 검사 후 스트리밍 다운로드됩니다')}><Icon name="download" size={12} />{f.name} · {fmtSize(f.size)}</button>)}
              </div>)}
            {c.hint && <details className="wg-hint"><summary>힌트 보기</summary><p>{c.hint}</p></details>}
          </Card>
          <section><h3 style={{ marginBottom: 'var(--s-3)' }}>토론</h3><p className="faint" style={{ fontSize: 'var(--fs-xs)' }}>플래그나 풀이를 그대로 적지 마세요. 아직 못 푼 사람이 있어요.</p><Comments target={`wargame:${c.id}`} compact /></section>
        </div>
        <aside className="stack">
          <Card>
            <h3 style={{ marginBottom: 'var(--s-3)' }}>플래그 제출</h3>
            {c.mine ? <div className="alert alert--info">내가 출제한 문제예요. 출제자는 풀 수 없습니다.</div>
              : c.solved ? <div className="alert alert--success">이미 해결한 문제입니다. 🎉</div>
              : (
                <form className="stack" onSubmit={submit}>
                  <Input className="input mono" value={flag} onChange={(e) => setFlag(e.target.value)} placeholder={c.flagFormat || 'MJSEC{...}'} autoComplete="off" spellCheck="false" aria-label="플래그" />
                  <Button variant="primary" type="submit" block disabled={busy || !flag.trim()}>{busy ? '확인 중…' : '제출'}</Button>
                  {res?.error && <div className="alert alert--danger" role="alert">{res.error}</div>}
                  {res && !res.error && !res.correct && <div className="alert alert--danger wg-shake" role="alert">오답입니다. 남은 시도 {res.remaining}회 (1분당 5회)</div>}
                  {res?.correct && !res.already && <div className="alert alert--success" role="status">정답! +{res.points}점{res.first ? ' · 🩸 First Blood!' : ''}</div>}
                  <span className="field__hint">대소문자를 구분합니다. 같은 문제는 1분에 5번까지 틀릴 수 있어요.</span>
                </form>)}
          </Card>
          <Card>
            <h3 style={{ marginBottom: 'var(--s-3)' }}>해결한 사람 {c.solvers.length}</h3>
            {!c.solvers.length ? <p className="faint" style={{ fontSize: 'var(--fs-sm)' }}>아직 아무도 풀지 못했어요.</p> : (
              <ol className="wg-solvers">{c.solvers.map((s) => <li key={s.order}><span className="mono faint">{s.order === 1 ? '🩸' : `#${s.order}`}</span><b><UserLink id={s.userId} name={s.name} /></b>{s.name === user.name && <span className="faint">(나)</span>}<span className="faint" style={{ marginLeft: 'auto', fontSize: 'var(--fs-xs)' }}>{timeAgo(s.at)}</span></li>)}</ol>)}
          </Card>
          {canManage && (
            <Card className="row row--between"><span className="faint" style={{ fontSize: 'var(--fs-sm)' }}>출제자 도구</span>
              <div className="row"><Button size="sm" variant="outline" to={`${W}/${c.id}/edit`}><Icon name="edit" size={14} />수정</Button>
                <Button size="sm" variant="danger" onClick={async () => { if (confirm('문제를 삭제할까요? 해결 기록과 점수도 함께 사라집니다.')) { try { await api.wargameDelete(id); toast('삭제되었습니다'); nav(W) } catch (e) { toast(e.message, 'danger') } } }}><Icon name="trash" size={14} />삭제</Button></div></Card>)}
        </aside>
      </div>
    </div>
  )
}
