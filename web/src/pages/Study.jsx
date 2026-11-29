import { useState } from 'react'
import { UserAvatar, UserLink } from '../components/Profile.jsx'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { gradeKey } from '../config/grade.js'
import { api } from '../lib/api.js'
import { ACCEPT, resizeCover, safeHttpUrl, validateFile } from '../lib/upload.js'
import Comments from '../components/Comments.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE } from '../config/nav.js'
import { STUDY_ROLE_LABEL, canStudy } from '../config/study.js'
import { Avatar, Button, Card, EmptyState, Field, Icon, Input, Markdown, Modal, PageHead, PhotoWall, Select, Skeleton, Tag, Textarea, fmtDate, fmtSize, timeAgo, useAsync, useToast } from '../components/ui/index.jsx'

// 스터디 대표 이미지 한 장 (16:9 로 잘라 저장)
function CoverPicker({ value, onChange }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    setBusy(true)
    try { onChange(await resizeCover(f)) } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) }
  }
  return (
    <Field label="대표 이미지 (선택)" hint="JPG·PNG·WEBP 한 장. 16:9 로 잘라서 저장돼요.">
      <div className="row row--wrap" style={{ alignItems: 'center' }}>
        {value ? <img src={value} alt="스터디 대표 이미지 미리보기" style={{ width: 160, height: 90, objectFit: 'cover', borderRadius: 'var(--r-2)', border: '1px solid var(--line)' }} /> : <div className="faint" style={{ width: 160, height: 90, display: 'grid', placeItems: 'center', border: '1px dashed var(--line)', borderRadius: 'var(--r-2)', fontSize: 'var(--fs-xs)' }}>이미지 없음</div>}
        <label className="btn btn--outline btn--sm">{busy ? '처리 중…' : value ? '바꾸기' : '이미지 선택'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} /></label>
        {value && <Button size="sm" variant="ghost" onClick={() => onChange('')}>삭제</Button>}
      </div>
    </Field>
  )
}

// 모집 설정(모집 중 여부·안내 문구)
function RecruitFields({ f, setF }) {
  return <>
    <label className="row" style={{ gap: 8, margin: '4px 0 var(--s-3)' }}><input type="checkbox" checked={!!f.recruiting} onChange={(e) => setF({ ...f, recruiting: e.target.checked })} /> <span>멘티 모집 중 (준회원 이상이 신청할 수 있어요)</span></label>
    {f.recruiting && <Field label="모집 안내 (선택)"><Input value={f.recruitNote || ''} maxLength={200} onChange={(e) => setF({ ...f, recruitNote: e.target.value })} placeholder="예: 주 1회 화요일 저녁 · 웹 기초 문법을 아는 분" /></Field>}
  </>
}

function CreateStudyModal({ onClose, onDone }) {
  const toast = useToast()
  const cands = useAsync(() => api.studyMentorCandidates(), [])
  const [f, setF] = useState({ title: '', field: '웹', gen: 9, period: '', desc: '', mentorId: '', cover: '', recruiting: true, recruitNote: '' })
  const [busy, setBusy] = useState(false)
  const mentorId = f.mentorId || cands.data?.[0]?.id || ''
  const go = async () => {
    setBusy(true)
    try { await api.studyCreate({ ...f, mentorId }); toast('스터디를 개설했어요'); onDone(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Modal title="스터디 개설" onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={go} disabled={busy || !f.title.trim() || !mentorId}>{busy ? '개설 중…' : '개설'}</Button></>}>
      <Field label="스터디 이름"><Input value={f.title} maxLength={60} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="예: 웹 해킹 입문반" /></Field>
      <div className="grid grid--2">
        <Field label="분야"><Input value={f.field} maxLength={20} onChange={(e) => setF({ ...f, field: e.target.value })} /></Field>
        <Field label="기수"><Input type="number" min="1" max="99" value={f.gen} onChange={(e) => setF({ ...f, gen: e.target.value })} /></Field>
      </div>
      <Field label="기간"><Input value={f.period} maxLength={40} onChange={(e) => setF({ ...f, period: e.target.value })} placeholder="2026.09 – 2026.12" /></Field>
      <Field label="멘토" hint="멘토는 멘티를 초대하고, 신청을 수락하고, 방출할 수 있어요."><Select value={mentorId} onChange={(e) => setF({ ...f, mentorId: e.target.value })}>{(cands.data || []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.gen}기)</option>)}</Select></Field>
      <Field label="소개"><Textarea style={{ minHeight: 90 }} maxLength={500} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} /></Field>
      <CoverPicker value={f.cover} onChange={(cover) => setF({ ...f, cover })} />
      <RecruitFields f={f} setF={setF} />
    </Modal>
  )
}

function StudyCard({ s, recruit }) {
  return (
    <Card to={`${LMS_BASE}/study/${s.id}`} className="study-card">
      {s.cover && <img src={s.cover} alt="" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'var(--r-2)', marginBottom: 'var(--s-3)' }} />}
      <div className="row row--between"><div className="row row--wrap"><Tag tone="accent">{s.field}</Tag>{s.myRole && <Tag tone={s.myRole === 'mentor' ? 'info' : undefined}>내 역할 · {STUDY_ROLE_LABEL[s.myRole]}</Tag>}{s.recruiting && s.status === 'open' && !s.myRole && <Tag tone="success">모집 중</Tag>}</div><Tag tone={s.status === 'open' ? 'success' : undefined}>{s.status === 'open' ? '진행 중' : '종료'}</Tag></div>
      <h3>{s.title}</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{recruit && s.recruitNote ? s.recruitNote : s.desc}</p>
      {recruit && <div className="row" style={{ marginBottom: 'var(--s-2)' }}>{s.myJoin?.type === 'application' ? <Tag tone="info">신청 완료 · 검토 대기</Tag> : s.myJoin?.type === 'invite' ? <Tag tone="accent">초대받음</Tag> : <span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>눌러서 자세히 보고 신청하세요</span>}</div>}
      <div className="row row--between" style={{ marginTop: 'auto' }}>
        <div className="row" style={{ gap: 'var(--s-2)' }}><div className="avatars">{s.members.slice(0, 4).map((m) => <Avatar key={m.key} userId={m.userId} name={m.name} title={`${m.name} · ${STUDY_ROLE_LABEL[m.role]}`} />)}</div><span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>멘토 {s.mentor} · {s.members.length}명</span></div>
        <span className="faint mono" style={{ fontSize: 'var(--fs-xs)' }}>{s.period}</span>
      </div>
    </Card>
  )
}

// 스터디 목록: 기본은 '내 스터디'. 준회원 이상은 '모집 중' 스터디를 보고 신청할 수 있고, 운영진은 '전체'도 본다. 신입부원은 내 스터디만 보인다.
export function StudyList() {
  const { role, user } = useAuth()
  const newbie = gradeKey(user) === 'newbie'
  const admin = role === 'admin'
  const toast = useToast()
  const { loading, data, reload } = useAsync(() => api.studies(), [])
  const invites = useAsync(() => api.myStudyInvites(), [])
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState('mine')
  const respond = async (j, ok) => {
    try { await api.studyRespond(j.id, ok); toast(ok ? '스터디에 참여했어요' : '초대를 거절했어요'); reload(); invites.reload() }
    catch (e) { toast(e.message, 'danger') }
  }
  const rows = data || []
  const mine = rows.filter((s) => s.myRole)
  const recruit = rows.filter((s) => s.recruiting && s.status === 'open' && !s.myRole)
  const tabs = [['mine', '내 스터디', mine], ...(!newbie ? [['recruit', '모집 중', recruit]] : []), ...(admin ? [['all', '전체', rows]] : [])]
  const cur = tabs.find((t) => t[0] === tab) || tabs[0]
  const list = cur[2]
  return (
    <>
      <PageHead eyebrow="Study" title="스터디" action={admin && <Button variant="primary" onClick={() => setCreating(true)}><Icon name="plus" size={16} />스터디 개설</Button>}>{newbie ? '신입부원은 참여 중인 스터디만 볼 수 있어요. 준회원이 되면 모집 중인 스터디에 지원할 수 있습니다.' : '내 스터디를 확인하고, 모집 중인 스터디에 지원해 보세요.'}</PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-6)' }}>
        {invites.data?.length > 0 && (
          <div className="stack" style={{ marginBottom: 'var(--s-5)' }}>{invites.data.map((j) => (
            <Card key={j.id} className="row row--between row--wrap" style={{ borderColor: 'var(--accent-line)' }}>
              <div><Tag tone="accent">초대</Tag> <b>{j.studyTitle}</b> 스터디에서 멘티로 초대했어요 <span className="faint" style={{ fontSize: 'var(--fs-sm)' }}>· {j.invitedBy} · {timeAgo(j.createdAt)}</span></div>
              <div className="row"><Button size="sm" variant="primary" onClick={() => respond(j, true)}>수락</Button><Button size="sm" variant="ghost" onClick={() => respond(j, false)}>거절</Button></div>
            </Card>))}</div>)}
        {tabs.length > 1 && <div className="row row--wrap" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>{tabs.map(([k, label, arr]) => <Button key={k} size="sm" variant={cur[0] === k ? 'primary' : 'outline'} onClick={() => setTab(k)}>{label} <span className="mono">{arr.length}</span></Button>)}</div>}
        {loading ? <div className="grid grid--3"><Skeleton h={220} /><Skeleton h={220} /><Skeleton h={220} /></div>
          : !list.length ? <EmptyState icon="book" title={cur[0] === 'mine' ? '아직 참여 중인 스터디가 없어요' : cur[0] === 'recruit' ? '지금 모집 중인 스터디가 없어요' : '스터디가 없습니다'}>{cur[0] === 'mine' ? (newbie ? '멘토나 운영진이 초대하면 여기에 나타납니다. 초대가 오면 위에서 수락하세요.' : '“모집 중” 탭에서 마음에 드는 스터디에 지원해 보세요.') : '새 스터디가 열리면 여기에 표시됩니다.'}</EmptyState>
          : <div className="grid grid--3">{list.map((s) => <StudyCard key={s.id} s={s} recruit={cur[0] === 'recruit'} />)}</div>}
      </div>
      {creating && <CreateStudyModal onClose={() => setCreating(false)} onDone={reload} />}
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

function ApplyStudyModal({ study, onClose, onDone }) {
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await api.studyApply(study.id, message); toast('참여 신청을 보냈어요. 멘토가 확인하면 알려드려요.'); onDone(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  return (
    <Modal title={`참여 신청 · ${study.title}`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={go} disabled={busy}>{busy ? '보내는 중…' : '신청하기'}</Button></>}>
      <Field label="멘토에게 한마디 (선택)" hint="참여하려는 이유나 목표를 적어 주세요. (300자)"><Textarea value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} /></Field>
    </Modal>
  )
}

// 멘토·운영진: 멘티 초대 / 신청 수락·거절 / 방출.  멘티·일반 부원: 참여 신청, 초대 수락·거절, 탈퇴.
function StudyMembers({ s, onChange }) {
  const { user, role } = useAuth()
  const toast = useToast()
  const manage = canStudy('invite', s.myRole, role)
  const joins = useAsync(() => (manage ? api.studyJoins(s.id) : Promise.resolve([])), [s.id, manage])
  const inv = useAsync(() => (manage ? api.studyInvitable(s.id) : Promise.resolve([])), [s.id, manage])
  const cands = useAsync(() => (role === 'admin' ? api.studyMentorCandidates() : Promise.resolve([])), [role])
  const [pick, setPick] = useState('')
  const [mentorPick, setMentorPick] = useState('')
  const [applying, setApplying] = useState(false)
  const refresh = () => { onChange(); joins.reload(); inv.reload() }
  const run = async (fn, msg) => { try { await fn(); if (msg) toast(msg); refresh() } catch (e) { toast(e.message, 'danger') } }
  const mentor = s.members.find((m) => m.role === 'mentor')
  const mentees = s.members.filter((m) => m.role === 'mentee')
  const apps = (joins.data || []).filter((j) => j.type === 'application' && j.status === 'pending')
  const sent = (joins.data || []).filter((j) => j.type === 'invite' && j.status === 'pending')
  const target = pick || inv.data?.[0]?.id || ''
  return (
    <>
      <Card>
        <h3>멤버 {s.members.length}명</h3>
        <ul className="smem">
          {[mentor, ...mentees].filter(Boolean).map((m) => (
            <li key={m.key} className="smem__row">
              <UserAvatar id={m.userId} name={m.name} /><span className="smem__n"><UserLink id={m.userId} name={m.name} />{m.userId === user.id && <span className="faint"> (나)</span>}</span>
              <Tag tone={m.role === 'mentor' ? 'accent' : undefined}>{STUDY_ROLE_LABEL[m.role]}</Tag>
              {manage && m.role === 'mentee' && <Button size="sm" variant="danger" onClick={() => confirm(`${m.name} 님을 스터디에서 방출할까요?`) && run(() => api.studyRemoveMember(s.id, m.key), '방출했어요')}>방출</Button>}
            </li>))}
        </ul>
        {s.myRole === 'mentee' && <Button size="sm" variant="ghost" style={{ marginTop: 'var(--s-3)' }} onClick={() => confirm('스터디에서 탈퇴할까요?') && run(() => api.studyLeave(s.id), '탈퇴했어요')}>스터디 탈퇴</Button>}
      </Card>

      {!s.myRole && role !== 'admin' && (
        <Card>
          <h3 style={{ marginBottom: 'var(--s-3)' }}>참여하기</h3>
          {s.myJoin?.type === 'invite' ? (
            <div className="stack" style={{ gap: 'var(--s-3)' }}><div className="alert alert--info">멘티로 초대받았어요.</div>
              <div className="row"><Button variant="primary" onClick={() => run(() => api.studyRespond(s.myJoin.id, true), '스터디에 참여했어요')}>수락</Button><Button variant="ghost" onClick={() => run(() => api.studyRespond(s.myJoin.id, false), '초대를 거절했어요')}>거절</Button></div></div>
          ) : s.myJoin?.type === 'application' ? <Tag tone="info">신청 완료 · 멘토 검토 대기</Tag>
            : s.status !== 'open' ? <Tag>종료된 스터디</Tag>
            : !s.recruiting ? <Tag>지금은 모집 중이 아니에요</Tag>
            : <div className="stack" style={{ gap: 'var(--s-3)' }}>{s.recruitNote && <p className="muted" style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>{s.recruitNote}</p>}<Button variant="primary" block onClick={() => setApplying(true)}>참여 신청</Button></div>}
        </Card>)}

      {manage && (
        <Card className="stack">
          <div><h3>멘티 관리</h3><p className="faint" style={{ fontSize: 'var(--fs-xs)', marginTop: 4 }}>멘토와 운영진은 멘티를 초대하고, 신청을 수락하고, 방출할 수 있어요.</p></div>
          <div className="smem-sec" style={{ borderTop: 0, paddingTop: 0 }}>
            <h4>멘티 초대</h4>
            {inv.data?.length ? <div className="row"><Select value={target} onChange={(e) => setPick(e.target.value)} aria-label="초대할 부원" style={{ height: 38 }}>{inv.data.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.gen}기)</option>)}</Select>
              <Button size="sm" variant="primary" disabled={!target || s.status !== 'open'} onClick={() => run(() => api.studyInvite(s.id, target), '초대를 보냈어요')}>초대</Button></div>
              : <p className="faint" style={{ fontSize: 'var(--fs-sm)' }}>초대할 수 있는 부원이 없어요.</p>}
          </div>
          <div className="smem-sec">
            <h4>받은 참여 신청 {apps.length > 0 && <span className="mono" style={{ color: 'var(--accent)' }}>{apps.length}</span>}</h4>
            {!apps.length ? <p className="faint" style={{ fontSize: 'var(--fs-sm)' }}>대기 중인 신청이 없어요.</p> : apps.map((j) => (
              <div key={j.id} className="stack" style={{ gap: 6 }}>
                <div className="smem-join"><span><b>{j.name}</b> <span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{timeAgo(j.createdAt)}</span></span>
                  <span className="row"><Button size="sm" variant="primary" onClick={() => run(() => api.studyDecide(j.id, 'accepted'), '멘티로 받았어요')}>수락</Button><Button size="sm" variant="ghost" onClick={() => run(() => api.studyDecide(j.id, 'rejected'), '거절했어요')}>거절</Button></span></div>
                {j.message && <p className="muted" style={{ fontSize: 'var(--fs-xs)', whiteSpace: 'pre-wrap' }}>{j.message}</p>}
              </div>))}
          </div>
          {sent.length > 0 && (
            <div className="smem-sec"><h4>보낸 초대 (응답 대기)</h4>
              {sent.map((j) => <div key={j.id} className="smem-join"><span><b>{j.name}</b> <span className="faint" style={{ fontSize: 'var(--fs-xs)' }}>{timeAgo(j.createdAt)}</span></span><Button size="sm" variant="ghost" onClick={() => run(() => api.studyCancelInvite(j.id), '초대를 취소했어요')}>취소</Button></div>)}
            </div>)}
          {role === 'admin' && (
            <div className="smem-sec"><h4>멘토 변경 (운영진)</h4>
              <div className="row"><Select value={mentorPick || mentor?.userId || ''} onChange={(e) => setMentorPick(e.target.value)} aria-label="멘토" style={{ height: 38 }}>{(cands.data || []).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.gen}기)</option>)}</Select>
                <Button size="sm" variant="outline" disabled={!mentorPick || mentorPick === mentor?.userId} onClick={() => confirm('멘토를 변경할까요? 기존 멘토는 멘티가 됩니다.') && run(() => api.studySetMentor(s.id, mentorPick), '멘토를 변경했어요')}>변경</Button></div>
            </div>)}
        </Card>)}
      {applying && <ApplyStudyModal study={s} onClose={() => setApplying(false)} onDone={refresh} />}
    </>
  )
}

// 스터디 정보 수정(운영진·멘토) · 종료/재개 · 삭제(운영진)
function EditStudyModal({ study, onClose, onDone }) {
  const { role } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ title: study.title, field: study.field, period: study.period || '', desc: study.desc || '', status: study.status, cover: study.cover || '', recruiting: !!study.recruiting, recruitNote: study.recruitNote || '' })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try { await api.studyUpdate(study.id, f); toast('스터디 정보를 저장했어요'); onDone(); onClose() }
    catch (e) { toast(e.message, 'danger'); setBusy(false) }
  }
  const del = async () => {
    if (!confirm('스터디와 과제·제출물·댓글이 모두 삭제됩니다. 되돌릴 수 없어요. 삭제할까요?')) return
    try { await api.studyDelete(study.id); toast('스터디를 삭제했어요'); nav(`${LMS_BASE}/study`) } catch (e) { toast(e.message, 'danger') }
  }
  return (
    <Modal title="스터디 정보 수정" onClose={onClose} footer={<>{role === 'admin' && <Button variant="danger" onClick={del} style={{ marginRight: 'auto' }}>삭제</Button>}<Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={save} disabled={busy || !f.title.trim()}>{busy ? '저장 중…' : '저장'}</Button></>}>
      <Field label="스터디 이름"><Input value={f.title} maxLength={60} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <div className="grid grid--2">
        <Field label="분야"><Input value={f.field} maxLength={20} onChange={(e) => setF({ ...f, field: e.target.value })} /></Field>
        <Field label="상태"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="open">진행 중</option><option value="closed">종료</option></Select></Field>
      </div>
      <Field label="기간"><Input value={f.period} maxLength={40} onChange={(e) => setF({ ...f, period: e.target.value })} /></Field>
      <Field label="소개"><Textarea style={{ minHeight: 90 }} maxLength={500} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} /></Field>
      <CoverPicker value={f.cover} onChange={(cover) => setF({ ...f, cover })} />
      {f.status === 'open' && <RecruitFields f={f} setF={setF} />}
    </Modal>
  )
}

export function StudyDetail() {
  const { id } = useParams()
  const { user, role } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const { loading, data: s, reload } = useAsync(() => api.study(id), [id])
  const counts = useAsync(() => api.commentCounts(`week:${id}:`), [id])
  const asg = useAsync(() => api.assignments(id), [id])
  const [edit, setEdit] = useState(false)
  const [open, setOpen] = useState(null)
  const [auto, setAuto] = useState(false)
  // 처음 열면 마감이 가장 가까운 미제출 과제의 주차(없으면 첫 주차)를 펼쳐 '이번 주'로 보여준다.
  if (!auto && s && asg.data) {
    setAuto(true)
    const nxt = asg.data.filter((a) => !a.mine && new Date(a.due) > new Date()).sort((a, b) => new Date(a.due) - new Date(b.due))[0]
    const w0 = nxt && s.weeks[nxt.week - 1] ? s.weeks[nxt.week - 1] : s.weeks[0]
    if (w0) setOpen(w0.id)
  }
  if (loading && !s) return <div className="container section"><Skeleton h={40} w="50%" /></div>
  if (!s) return <div className="container section"><EmptyState title="스터디를 찾을 수 없습니다" /></div>
  return (
    <>
      <PageHead eyebrow={`${s.gen}기 · ${s.field}`} title={s.title} action={<div className="row">{canStudy('editInfo', s.myRole, role) && <Button variant="outline" onClick={() => setEditing(true)}><Icon name="edit" size={14} />정보 수정</Button>}<Button variant="ghost" to={`${LMS_BASE}/study/${s.id}/assignments`}>과제 모아보기</Button></div>}>{s.desc}</PageHead>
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
                          <WeekAssignments studyId={id} week={i + 1} list={asg.data || []} admin={role === 'admin'} reload={asg.reload} />
                          <h4 style={{ margin: 'var(--s-5) 0 var(--s-2)' }}>댓글</h4>
                          <Comments target={`week:${id}:${w.id}`} compact onChange={counts.reload} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          <div style={{ marginTop: 'var(--s-8)' }}>
            <h2 style={{ fontSize: 'var(--fs-xl)', marginBottom: 'var(--s-4)' }}>활동 사진 <span className="faint mono" style={{ fontSize: 'var(--fs-sm)' }}>{(s.photos || []).length}장</span></h2>
            <PhotoWall photos={s.photos || []} canAdd={role === 'admin' || !!s.myRole}
              canDelete={(p) => role === 'admin' || s.myRole === 'mentor' || p.authorId === user?.id}
              onAdd={async (d) => { await api.studyPhotoAdd(s.id, d); reload() }}
              onDelete={async (p) => { try { await api.studyPhotoDelete(s.id, p.id); reload() } catch (e) { toast(e.message, 'danger') } }}
              empty={s.myRole || role === 'admin' ? '스터디 활동 사진을 올려 보세요.' : '아직 올라온 활동 사진이 없어요.'} />
          </div>
        </section>
        <aside className="stack">
          <Card>{s.cover && <img src={s.cover} alt="" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'var(--r-2)', marginBottom: 'var(--s-3)' }} />}<h3 style={{ marginBottom: 'var(--s-3)' }}>정보</h3>
            <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>
              <div className="row row--between"><dt className="muted">멘토</dt><dd style={{ margin: 0 }}><UserLink id={s.members.find((m) => m.role === 'mentor')?.userId} name={s.mentor} /></dd></div>
              <div className="row row--between"><dt className="muted">기간</dt><dd style={{ margin: 0 }} className="mono">{s.period}</dd></div>
              <div className="row row--between"><dt className="muted">상태</dt><dd style={{ margin: 0 }}>{s.status === 'open' ? '진행 중' : '종료'}</dd></div>
            </dl></Card>
          <StudyMembers s={s} onChange={reload} />
        </aside>
      </div>
      {editing && <EditStudyModal study={s} onClose={() => setEditing(false)} onDone={reload} />}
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

// 과제 카드: 커리큘럼 주차 안과 과제 목록 페이지가 함께 쓴다.
function AssignmentCard({ a, admin, onSubmit, onReview, compact }) {
  const late = new Date(a.due) < new Date()
  return (
    <Card className="assign">
      <div className="assign__head">
        <div><div className="row" style={{ marginBottom: 6 }}>{!compact && <Tag>Week {a.week}</Tag>}{a.mine ? <Tag tone={a.mine.status === 'reviewed' ? 'success' : 'info'}>{a.mine.status === 'reviewed' ? '채점 완료' : '제출됨'}</Tag> : <Tag tone={late ? 'danger' : 'warning'}>{late ? '미제출 · 마감' : '미제출'}</Tag>}</div>
          <h3>{a.title}</h3></div>
        <div className={`due ${late ? 'is-late' : ''}`}>마감 {fmtDate(a.due)} {late && '· 잠김'}</div>
      </div>
      <p className="muted">{a.desc}</p>
      {a.mine?.feedback && <div className="feedback"><div className="row row--between"><b>운영진 피드백</b><span className="score">{a.mine.score}점</span></div><p style={{ marginTop: 6 }}>{a.mine.feedback}</p></div>}
      {!admin && <div><Button variant={a.mine ? 'outline' : 'primary'} size="sm" disabled={late} onClick={() => onSubmit(a)}>{late ? <><Icon name="lock" size={14} />마감됨</> : a.mine ? '재제출' : '제출하기'}</Button></div>}
      {admin && (
        <div><div className="field__label" style={{ marginBottom: 8 }}>제출 현황 {a.submissions.length}건</div>
          <div className="row row--wrap">{a.submissions.length ? a.submissions.map((x) => <Button key={x.id} size="sm" variant="outline" onClick={() => onReview(x)}>{x.userName}{x.status === 'reviewed' ? ` · ${x.score}점` : ''}</Button>) : <span className="faint">아직 제출이 없습니다</span>}</div></div>)}
    </Card>
  )
}

function NewAssignmentModal({ studyId, week, onClose, onDone }) {
  const toast = useToast()
  const [draft, setDraft] = useState({ title: '', desc: '', due: '', week })
  return (
    <Modal title="과제 등록" onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" disabled={!draft.title || !draft.due} onClick={async () => { try { await api.createAssignment({ ...draft, studyId, due: new Date(draft.due).toISOString(), week: Number(draft.week) }); toast('과제가 등록되었습니다'); onDone(); onClose() } catch (e) { toast(e.message, 'danger') } }}>등록</Button></>}>
      <Field label="제목"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
      <Field label="설명"><Textarea value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} /></Field>
      <div className="grid grid--2"><Field label="마감일"><Input type="datetime-local" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} /></Field><Field label="주차"><Input type="number" min="1" value={draft.week} onChange={(e) => setDraft({ ...draft, week: e.target.value })} /></Field></div>
    </Modal>
  )
}

// 커리큘럼 주차 하단: 그 주차 과제(제출·채점)
function WeekAssignments({ studyId, week, list, admin, reload }) {
  const [sub, setSub] = useState(null)
  const [rev, setRev] = useState(null)
  const [newA, setNewA] = useState(false)
  const mine = list.filter((a) => a.week === week)
  return (
    <div className="stack" style={{ gap: 'var(--s-3)', marginTop: 'var(--s-4)' }}>
      <div className="row row--between"><h4 style={{ margin: 0 }}>이번 주 과제 <span className="faint mono">{mine.length}</span></h4>{admin && <Button size="sm" variant="outline" onClick={() => setNewA(true)}><Icon name="plus" size={14} />과제 등록</Button>}</div>
      {mine.length ? mine.map((a) => <AssignmentCard key={a.id} a={a} admin={admin} compact onSubmit={setSub} onReview={setRev} />) : <p className="faint" style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>이 주차에 등록된 과제가 없어요.</p>}
      {sub && <SubmitModal a={sub} onClose={() => setSub(null)} onDone={reload} />}
      {rev && <ReviewModal s={rev} onClose={() => setRev(null)} onDone={reload} />}
      {newA && <NewAssignmentModal studyId={studyId} week={week} onClose={() => setNewA(false)} onDone={reload} />}
    </div>
  )
}

export function Assignments() {
  const { id } = useParams()
  const { role } = useAuth()
  const study = useAsync(() => api.study(id), [id])
  const { loading, data, reload } = useAsync(() => api.assignments(id), [id])
  const [sub, setSub] = useState(null)
  const [rev, setRev] = useState(null)
  const [newA, setNewA] = useState(false)
  const admin = role === 'admin'
  return (
    <>
      <PageHead eyebrow={study.data?.title || 'Study'} title="과제 모아보기" action={admin && <Button variant="primary" onClick={() => setNewA(true)}><Icon name="plus" size={16} />과제 등록</Button>}>과제 제출은 스터디 커리큘럼의 각 주차에서도 할 수 있어요. 마감 후에는 제출이 잠깁니다. 본인 제출물은 본인과 운영진만 볼 수 있습니다.</PageHead>
      <div className="container section--tight stack" style={{ paddingTop: 'var(--s-6)' }}>
        <div className="crumbs"><Link to={`${LMS_BASE}/study`}>스터디</Link><span>/</span><Link to={`${LMS_BASE}/study/${id}`}>{study.data?.title}</Link></div>
        {loading ? <Skeleton h={160} /> : !data.length ? <EmptyState icon="file" title="등록된 과제가 없습니다">운영진이 과제를 등록하면 여기에 표시됩니다.</EmptyState> :
          data.map((a) => <AssignmentCard key={a.id} a={a} admin={admin} onSubmit={setSub} onReview={setRev} />)}
      </div>
      {sub && <SubmitModal a={sub} onClose={() => setSub(null)} onDone={reload} />}
      {rev && <ReviewModal s={rev} onClose={() => setRev(null)} onDone={reload} />}
      {newA && <NewAssignmentModal studyId={id} week={1} onClose={() => setNewA(false)} onDone={reload} />}
    </>
  )
}
