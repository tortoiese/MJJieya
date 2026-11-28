import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { ACCEPT, safeHttpUrl, validateFile } from '../lib/upload.js'
import Comments from '../components/Comments.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE } from '../config/nav.js'
import { Button, Card, EmptyState, Field, Icon, Input, Markdown, Modal, PageHead, Skeleton, Tag, Textarea, fmtDate, fmtSize, useAsync, useToast } from '../components/ui/index.jsx'

export function StudyList() {
  const { loading, data } = useAsync(() => api.studies(), [])
  return (
    <>
      <PageHead eyebrow="Study" title="스터디">기수별·분야별 스터디에 참여하고 과제를 제출하세요.</PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-6)' }}>
        {loading ? <div className="grid grid--3"><Skeleton h={220} /><Skeleton h={220} /><Skeleton h={220} /></div> : (
          <div className="grid grid--3">{data.map((s) => (
            <Card key={s.id} to={`${LMS_BASE}/study/${s.id}`} className="study-card">
              <div className="row row--between"><Tag tone="accent">{s.field}</Tag><Tag tone={s.status === 'open' ? 'success' : undefined}>{s.status === 'open' ? '진행 중' : '종료'}</Tag></div>
              <h3>{s.title}</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{s.desc}</p>
              <div className="row row--between" style={{ marginTop: 'auto' }}>
                <div className="avatars">{s.members.slice(0, 4).map((m) => <span key={m} className="avatar">{m[0]}</span>)}</div>
                <span className="faint mono" style={{ fontSize: 'var(--fs-xs)' }}>{s.period}</span>
              </div>
            </Card>))}</div>)}
      </div>
    </>
  )
}

const newId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const blankWeek = () => ({ id: newId(), title: '', desc: '', links: [], files: [] })

// Markdown 일괄 가져오기: "## 주차 제목" 아래 본문을 설명으로 변환한다.
function parseCurriculumMd(text) {
  return text.split(/^##\s+/m).slice(1).map((chunk) => {
    const [title, ...rest] = chunk.split('\n')
    return { ...blankWeek(), title: title.trim().slice(0, 120), desc: rest.join('\n').trim() }
  }).filter((w) => w.title)
}

function CurriculumEditor({ study, onCancel, onSaved }) {
  const toast = useToast()
  const [weeks, setWeeks] = useState(() => study.weeks.map((w) => ({ ...w, links: w.links.map((l) => ({ ...l })), files: [...w.files] })))
  const [busy, setBusy] = useState(false)
  const upd = (i, fn) => setWeeks((l) => l.map((w, k) => (k === i ? { ...w, ...(typeof fn === 'function' ? fn(w) : fn) } : w)))
  const move = (i, d) => setWeeks((l) => { const j = i + d; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n })
  const del = (i) => { if (confirm('이 주차와 달린 댓글이 함께 삭제됩니다. 삭제할까요?')) setWeeks((l) => l.filter((_, k) => k !== i)) }
  const attach = (i, file) => {
    if (!file) return
    const bad = validateFile(file); if (bad) return toast(bad, 'danger')
    upd(i, (w) => ({ files: [...w.files, { name: file.name, size: file.size }] }))
  }
  const importMd = async (file) => {
    if (!file) return
    if (!/\.md$/i.test(file.name)) return toast('.md 파일만 가져올 수 있습니다', 'danger')
    const bad = validateFile(file); if (bad) return toast(bad, 'danger')
    const parsed = parseCurriculumMd(await file.text())
    if (!parsed.length) return toast('"## 주차 제목" 형식의 항목을 찾지 못했습니다', 'danger')
    setWeeks((l) => [...l, ...parsed]); toast(`${parsed.length}개 주차를 가져왔습니다. 저장을 눌러 반영하세요.`)
  }
  const save = async () => {
    const empty = weeks.findIndex((w) => !w.title.trim())
    if (empty >= 0) return toast(`W${empty + 1} 제목을 입력하세요`, 'danger')
    for (const [i, w] of weeks.entries()) for (const l of w.links) if (!safeHttpUrl(l.url)) return toast(`W${i + 1}: 링크는 http(s) 주소만 가능합니다`, 'danger')
    setBusy(true)
    try { await api.saveCurriculum(study.id, weeks.map((w) => ({ ...w, title: w.title.trim(), links: w.links.map((l) => ({ label: l.label.trim(), url: safeHttpUrl(l.url) })) }))); toast('커리큘럼이 저장되었습니다'); onSaved() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <label className="btn btn--outline btn--sm"><Icon name="clip" size={14} />Markdown 가져오기<input type="file" accept=".md,text/markdown" hidden onChange={(e) => { importMd(e.target.files[0]); e.target.value = '' }} /></label>
        <div className="row"><Button variant="ghost" size="sm" onClick={onCancel}>취소</Button><Button variant="primary" size="sm" onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</Button></div>
      </div>
      <p className="faint" style={{ fontSize: 'var(--fs-xs)' }}>Markdown 형식: <code>## 주차 제목</code> 아래에 설명을 적으면 주차로 변환됩니다. 파일은 PDF·PPTX·MD·ZIP·이미지만 첨부할 수 있습니다.</p>
      {weeks.map((w, i) => (
        <Card key={w.id} className="wkedit">
          <div className="wkedit__head">
            <span className="wk__no">W{i + 1}</span>
            <Input placeholder="주차 제목" maxLength={120} value={w.title} onChange={(e) => upd(i, { title: e.target.value })} aria-label={`W${i + 1} 제목`} />
            <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로"><Icon name="up" size={16} /></button>
            <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === weeks.length - 1} aria-label="아래로"><Icon name="down" size={16} /></button>
            <button type="button" className="icon-btn" onClick={() => del(i)} aria-label="주차 삭제"><Icon name="trash" size={16} /></button>
          </div>
          <Textarea placeholder="설명 (Markdown)" style={{ minHeight: 96 }} value={w.desc} onChange={(e) => upd(i, { desc: e.target.value })} aria-label={`W${i + 1} 설명`} />
          {w.links.map((l, k) => (
            <div key={k} className="wkedit__row">
              <Input placeholder="링크 이름" value={l.label} onChange={(e) => upd(i, (x) => ({ links: x.links.map((y, z) => (z === k ? { ...y, label: e.target.value } : y)) }))} aria-label="링크 이름" />
              <Input placeholder="https://" value={l.url} onChange={(e) => upd(i, (x) => ({ links: x.links.map((y, z) => (z === k ? { ...y, url: e.target.value } : y)) }))} aria-label="링크 주소" />
              <button type="button" className="icon-btn" onClick={() => upd(i, (x) => ({ links: x.links.filter((_, z) => z !== k) }))} aria-label="링크 삭제"><Icon name="x" size={16} /></button>
            </div>
          ))}
          <div className="wk__files">
            {w.files.map((f, k) => <span key={k} className="tag"><Icon name="clip" size={12} />{f.name} · {fmtSize(f.size)}<button type="button" className="cmt__del" style={{ marginLeft: 2, padding: 0 }} onClick={() => upd(i, (x) => ({ files: x.files.filter((_, z) => z !== k) }))} aria-label="첨부 삭제"><Icon name="x" size={12} /></button></span>)}
            <Button size="sm" variant="ghost" onClick={() => upd(i, (x) => ({ links: [...x.links, { label: '', url: '' }] }))}><Icon name="link" size={14} />링크 추가</Button>
            <label className="btn btn--ghost btn--sm"><Icon name="clip" size={14} />파일 첨부<input type="file" accept={ACCEPT} hidden onChange={(e) => { attach(i, e.target.files[0]); e.target.value = '' }} /></label>
          </div>
        </Card>
      ))}
      <Button variant="outline" onClick={() => setWeeks((l) => [...l, blankWeek()])}><Icon name="plus" size={16} />주차 추가</Button>
    </div>
  )
}

export function StudyDetail() {
  const { id } = useParams()
  const { role } = useAuth()
  const toast = useToast()
  const { loading, data: s, reload } = useAsync(() => api.study(id), [id])
  const counts = useAsync(() => api.commentCounts(`week:${id}:`), [id])
  const [edit, setEdit] = useState(false)
  const [open, setOpen] = useState(null)
  if (loading && !s) return <div className="container section"><Skeleton h={40} w="50%" /></div>
  if (!s) return <div className="container section"><EmptyState title="스터디를 찾을 수 없습니다" /></div>
  return (
    <>
      <PageHead eyebrow={`${s.gen}기 · ${s.field}`} title={s.title} action={<Button variant="primary" to={`${LMS_BASE}/study/${s.id}/assignments`}>과제 제출 <Icon name="arrow" size={16} /></Button>}>{s.desc}</PageHead>
      <div className="container section two-col">
        <section>
          <div className="row row--between" style={{ marginBottom: 'var(--s-4)' }}>
            <h2 style={{ fontSize: 'var(--fs-xl)' }}>커리큘럼 <span className="faint mono" style={{ fontSize: 'var(--fs-sm)' }}>{s.weeks.length}주</span></h2>
            {role === 'admin' && !edit && <Button variant="outline" size="sm" onClick={() => setEdit(true)}><Icon name="edit" size={14} />커리큘럼 편집</Button>}
          </div>
          {edit ? <CurriculumEditor study={s} onCancel={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); counts.reload() }} />
            : !s.weeks.length ? <EmptyState icon="book" title="등록된 커리큘럼이 없습니다" action={role === 'admin' && <Button variant="primary" onClick={() => setEdit(true)}>커리큘럼 만들기</Button>}>운영진이 주차별 커리큘럼을 등록하면 여기에 표시됩니다.</EmptyState>
            : (
              <ol className="wk">
                {s.weeks.map((w, i) => {
                  const isOpen = open === w.id
                  const n = w.files.length + w.links.length
                  return (
                    <li key={w.id} className={`wk__item ${isOpen ? 'is-open' : ''}`}>
                      <button className="wk__head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : w.id)}>
                        <span className="wk__no">W{i + 1}</span><span className="wk__t">{w.title}</span>
                        {n > 0 && <span className="wk__chip" title="첨부"><Icon name="clip" size={13} />{n}</span>}
                        <span className="wk__chip" title="댓글"><Icon name="msg" size={13} />{counts.data?.[`week:${id}:${w.id}`] || 0}</span>
                        <span className="wk__chev"><Icon name="down" size={16} /></span>
                      </button>
                      {isOpen && (
                        <div className="wk__body">
                          {w.desc ? <Markdown text={w.desc} /> : <p className="faint">등록된 설명이 없습니다.</p>}
                          {n > 0 && (
                            <div className="wk__files">
                              {w.files.map((f, k) => <button key={k} className="tag" onClick={() => toast('로컬 mock: 실제 서버에서는 권한 검사 후 스트리밍 다운로드됩니다')}><Icon name="download" size={12} />{f.name} · {fmtSize(f.size)}</button>)}
                              {w.links.map((l, k) => safeHttpUrl(l.url) && <a key={k} className="tag" href={safeHttpUrl(l.url)} target="_blank" rel="noopener noreferrer"><Icon name="link" size={12} />{l.label || l.url}</a>)}
                            </div>
                          )}
                          <Comments target={`week:${id}:${w.id}`} compact onChange={counts.reload} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
        </section>
        <aside className="stack">
          <Card><h3 style={{ marginBottom: 'var(--s-3)' }}>정보</h3>
            <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>
              <div className="row row--between"><dt className="muted">멘토</dt><dd style={{ margin: 0 }}>{s.mentor}</dd></div>
              <div className="row row--between"><dt className="muted">기간</dt><dd style={{ margin: 0 }} className="mono">{s.period}</dd></div>
              <div className="row row--between"><dt className="muted">상태</dt><dd style={{ margin: 0 }}>{s.status === 'open' ? '진행 중' : '종료'}</dd></div>
            </dl></Card>
          <Card><h3 style={{ marginBottom: 'var(--s-3)' }}>멤버 {s.members.length}명</h3>
            <div className="row row--wrap">{s.members.map((m) => <Tag key={m}>{m}</Tag>)}</div></Card>
        </aside>
      </div>
    </>
  )
}

function SubmitModal({ a, onClose, onDone }) {
  const toast = useToast()
  const prev = a.mine
  const [f, setF] = useState({ text: prev?.text || '', link: prev?.link || '', fileName: prev?.fileName || '' })
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await api.submit(a.id, f); toast(prev ? '재제출되었습니다' : '제출되었습니다'); onDone(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Modal title={`${prev ? '재제출' : '제출'} · ${a.title}`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={go} disabled={busy || (!f.text && !f.link && !f.fileName)}>{busy ? '제출 중…' : '제출'}</Button></>}>
      <Field label="내용"><Textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
      <Field label="링크 (선택)"><Input type="url" placeholder="https://" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></Field>
      <Field label="파일 (선택)" hint="자료실과 동일한 업로드 모듈·검증 정책을 사용합니다."><input type="file" className="input" style={{ paddingTop: 9 }} onChange={(e) => setF({ ...f, fileName: e.target.files[0]?.name || '' })} /></Field>
    </Modal>
  )
}

function ReviewModal({ s, onClose, onDone }) {
  const toast = useToast()
  const [score, setScore] = useState(s.score ?? '')
  const [fb, setFb] = useState(s.feedback || '')
  return (
    <Modal title={`${s.userName} 제출물`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>닫기</Button><Button variant="primary" onClick={async () => { await api.feedback(s.id, { score: Number(score), feedback: fb }); toast('피드백이 저장되었습니다'); onDone(); onClose() }}>저장</Button></>}>
      <pre className="prose" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{s.text}</pre>
      {safeHttpUrl(s.link) && <a className="prose" href={safeHttpUrl(s.link)} target="_blank" rel="noopener noreferrer"><Icon name="ext" size={14} /> {safeHttpUrl(s.link)}</a>}
      <Field label="점수"><Input type="number" min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} /></Field>
      <Field label="피드백"><Textarea value={fb} onChange={(e) => setFb(e.target.value)} /></Field>
    </Modal>
  )
}

export function Assignments() {
  const { id } = useParams()
  const { role } = useAuth()
  const toast = useToast()
  const study = useAsync(() => api.study(id), [id])
  const { loading, data, reload } = useAsync(() => api.assignments(id), [id])
  const [sub, setSub] = useState(null)
  const [rev, setRev] = useState(null)
  const [newA, setNewA] = useState(false)
  const [draft, setDraft] = useState({ title: '', desc: '', due: '', week: 1 })
  const admin = role === 'admin'
  return (
    <>
      <PageHead eyebrow={study.data?.title || 'Study'} title="과제 제출" action={admin && <Button variant="primary" onClick={() => setNewA(true)}><Icon name="plus" size={16} />과제 등록</Button>}>마감 후에는 제출이 잠깁니다. 본인 제출물은 본인과 운영진만 볼 수 있습니다.</PageHead>
      <div className="container section--tight stack" style={{ paddingTop: 'var(--s-6)' }}>
        <div className="crumbs"><Link to={`${LMS_BASE}/study`}>스터디</Link><span>/</span><Link to={`${LMS_BASE}/study/${id}`}>{study.data?.title}</Link></div>
        {loading ? <Skeleton h={160} /> : !data.length ? <EmptyState icon="file" title="등록된 과제가 없습니다">운영진이 과제를 등록하면 여기에 표시됩니다.</EmptyState> :
          data.map((a) => {
            const late = new Date(a.due) < new Date()
            return (
              <Card key={a.id} className="assign">
                <div className="assign__head">
                  <div><div className="row" style={{ marginBottom: 6 }}><Tag>Week {a.week}</Tag>{a.mine ? <Tag tone={a.mine.status === 'reviewed' ? 'success' : 'info'}>{a.mine.status === 'reviewed' ? '채점 완료' : '제출됨'}</Tag> : <Tag tone={late ? 'danger' : 'warning'}>{late ? '미제출 · 마감' : '미제출'}</Tag>}</div>
                    <h3>{a.title}</h3></div>
                  <div className={`due ${late ? 'is-late' : ''}`}>마감 {fmtDate(a.due)} {late && '· 잠김'}</div>
                </div>
                <p className="muted">{a.desc}</p>
                {a.mine?.feedback && <div className="feedback"><div className="row row--between"><b>운영진 피드백</b><span className="score">{a.mine.score}점</span></div><p style={{ marginTop: 6 }}>{a.mine.feedback}</p></div>}
                {!admin && <div><Button variant={a.mine ? 'outline' : 'primary'} size="sm" disabled={late} onClick={() => setSub(a)}>{late ? <><Icon name="lock" size={14} />마감됨</> : a.mine ? '재제출' : '제출하기'}</Button></div>}
                {admin && (
                  <div><div className="field__label" style={{ marginBottom: 8 }}>제출 현황 {a.submissions.length}건</div>
                    <div className="row row--wrap">{a.submissions.length ? a.submissions.map((s) => <Button key={s.id} size="sm" variant="outline" onClick={() => setRev(s)}>{s.userName}{s.status === 'reviewed' ? ` · ${s.score}점` : ''}</Button>) : <span className="faint">아직 제출이 없습니다</span>}</div></div>)}
              </Card>)
          })}
      </div>
      {sub && <SubmitModal a={sub} onClose={() => setSub(null)} onDone={reload} />}
      {rev && <ReviewModal s={rev} onClose={() => setRev(null)} onDone={reload} />}
      {newA && (
        <Modal title="과제 등록" onClose={() => setNewA(false)} footer={<><Button variant="ghost" onClick={() => setNewA(false)}>취소</Button><Button variant="primary" disabled={!draft.title || !draft.due} onClick={async () => { await api.createAssignment({ ...draft, studyId: id, due: new Date(draft.due).toISOString(), week: Number(draft.week) }); toast('과제가 등록되었습니다'); setNewA(false); reload() }}>등록</Button></>}>
          <Field label="제목"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
          <Field label="설명"><Textarea value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} /></Field>
          <div className="grid grid--2"><Field label="마감일"><Input type="datetime-local" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} /></Field><Field label="주차"><Input type="number" min="1" value={draft.week} onChange={(e) => setDraft({ ...draft, week: e.target.value })} /></Field></div>
        </Modal>)}
    </>
  )
}
