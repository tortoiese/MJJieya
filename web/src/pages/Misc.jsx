import { useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE } from '../config/nav.js'
import { ALUMNI_FEATURES, GRADES, gradeOf, honorTags, isLeader, isTop, nextGrade, postLabel, semesterLabel, semesterIndex } from '../config/grade.js'
import { resizeProfilePhoto } from '../lib/upload.js'
import { Avatar, Button, Card, EmptyState, Modal, Field, Icon, Input, Markdown, PageHead, Select, Skeleton, Table, Tag, Textarea, fmtDate, useAsync, useToast } from '../components/ui/index.jsx'

export function About() {
  const { user } = useAuth()
  const vals = [['01', '호기심', '왜 동작하는지, 어떻게 깨지는지 끝까지 파고듭니다.'], ['02', '공유', '푼 문제와 배운 것은 자료로 남겨 다음 기수에게 넘깁니다.'], ['03', '윤리', '배운 기술은 허가된 환경에서만, 지키기 위해 사용합니다.']]
  return (
    <>
      <PageHead eyebrow="About" title="MJSEC 소개">명지대학교 정보보안 동아리 MJSEC은 공격을 이해하고 방어를 설계하는 학생들의 모임입니다.</PageHead>
      <div className="container section">
        <div className="about-grid">{vals.map(([n, t, d]) => <Card key={n} className="value"><b>{n}</b><div><h3 style={{ marginBottom: 6 }}>{t}</h3><p className="muted">{d}</p></div></Card>)}</div>
        <div style={{ marginTop: 'var(--s-7)' }}>
          <h2 style={{ fontSize: 'var(--fs-2xl)', marginBottom: 'var(--s-4)' }}>활동 분야</h2>
          <div className="row row--wrap">{['웹 해킹', '시스템/포너블', '리버싱', '암호', '포렌식', '모의해킹', '클라우드 보안'].map((t) => <Tag key={t} tone="accent">{t}</Tag>)}</div>
        </div>
        {!user && <div className="cta-band" style={{ marginTop: 'var(--s-8)' }}><h2>함께할 사람을 찾고 있어요</h2><p>경험은 필요 없습니다.</p><Button variant="primary" size="lg" to="/recruit">입부 신청</Button></div>}
      </div>
    </>
  )
}

export function HallOfFame() {
  const { loading, data } = useAsync(() => api.hof(), [])
  const years = data ? [...new Set(data.map((h) => h.year))].sort((a, b) => b - a) : []
  return (
    <>
      <PageHead eyebrow="Hall of Fame" title="명예의 전당">MJSEC 부원들이 만든 성과의 기록. 카드를 눌러 자세한 내용을 확인하세요.</PageHead>
      <div className="container section--tight">
        {loading ? <Skeleton h={200} /> : (
          <div className="timeline">{years.map((y) => (
            <section key={y}><div className="year">{y}</div>
              {data.filter((h) => h.year === y).map((h) => (
                <Card key={h.id} to={`/hall-of-fame/${h.id}`} className="hof"><div className="hof__rank">{h.rank}</div>
                  <div style={{ flex: 1, minWidth: 0 }}><h3>{h.event}</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{h.desc}</p>
                    <div className="row row--wrap" style={{ marginTop: 10 }}><Tag tone="accent"><Icon name="trophy" size={12} />{h.team}</Tag>{h.members.map((m) => <Tag key={m}>{m}</Tag>)}</div></div>
                  <span className="hof__go" aria-hidden="true"><Icon name="right" size={20} /></span></Card>))}
            </section>))}</div>)}
      </div>
    </>
  )
}

export function HofDetail() {
  const { id } = useParams()
  const { loading, data: h } = useAsync(() => api.hofGet(id), [id])
  if (loading && !h) return <div className="container section"><Skeleton h={40} w="50%" /><div style={{ height: 16 }} /><Skeleton h={240} /></div>
  if (!h) return <div className="container section"><EmptyState icon="trophy" title="기록을 찾을 수 없습니다" action={<Button to="/hall-of-fame">목록으로</Button>}>삭제되었거나 존재하지 않는 기록입니다.</EmptyState></div>
  const row = (k, v) => v ? <div className="row row--between" style={{ alignItems: 'flex-start' }}><dt className="muted">{k}</dt><dd style={{ margin: 0, textAlign: 'right' }}>{v}</dd></div> : null
  return (
    <>
      <PageHead eyebrow={`Hall of Fame · ${h.year}`} title={h.event}>{h.desc}</PageHead>
      <div className="container section--tight" style={{ paddingTop: 'var(--s-5)' }}>
        <div className="crumbs"><Link to="/hall-of-fame">명예의 전당</Link><span>/</span><span>{h.event}</span></div>
        <div className="two-col">
          <article className="card wiki__doc">{h.detail ? <Markdown text={h.detail} /> : <p className="faint">상세 내용이 아직 등록되지 않았습니다.</p>}</article>
          <aside className="stack">
            <Card className="hof-sum">
              <div className="hof__rank hof__rank--lg">{h.rank}</div>
              <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)', gap: 'var(--s-2)', width: '100%' }}>
                {row('대회', h.event)}{row('연도', h.year)}{row('일시', h.date)}{row('주최', h.organizer)}{row('장소', h.place)}{row('팀', h.team)}
              </dl>
            </Card>
            <Card><h3 style={{ marginBottom: 'var(--s-3)' }}>팀원 {h.members.length}명</h3><div className="row row--wrap">{h.members.map((m) => <Tag key={m}>{m}</Tag>)}</div></Card>
            <Button variant="outline" to="/hall-of-fame"><Icon name="left" size={16} />목록으로</Button>
          </aside>
        </div>
      </div>
    </>
  )
}

export function Recruit() {
  const toast = useToast()
  const info = useAsync(() => api.recruitInfo(), [])
  const [f, setF] = useState({ name: '', studentNo: '', dept: '', phone: '', motive: '', consent: false, website: '' })
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (!/^\d{8}$/.test(f.studentNo)) return setErr('학번은 8자리 숫자입니다.')
    setBusy(true)
    try { await api.recruitApply(f); setDone(true) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (done) return <div className="container section"><div className="narrow"><EmptyState icon="check" title="신청이 접수되었습니다" action={<Button to="/">홈으로</Button>}>결과는 입력하신 연락처로 안내드립니다.</EmptyState></div></div>
  const r = info.data
  return (
    <>
      <PageHead eyebrow="Recruit" title="입부 신청">{r ? `모집 기간 ${r.start} ~ ${r.end}` : ' '}</PageHead>
      {r && !r.open ? <div className="container section"><EmptyState title="현재 모집 기간이 아닙니다">다음 모집 때 만나요.</EmptyState></div> : (
        <form className="container section stack" style={{ maxWidth: 620 }} onSubmit={submit}>
          <div className="grid grid--2"><Field label="이름"><Input required value={f.name} onChange={set('name')} /></Field><Field label="학번"><Input required inputMode="numeric" maxLength={8} placeholder="60xxxxxx" value={f.studentNo} onChange={set('studentNo')} /></Field></div>
          <div className="grid grid--2"><Field label="학과"><Input required value={f.dept} onChange={set('dept')} /></Field><Field label="연락처"><Input required type="tel" placeholder="010-0000-0000" value={f.phone} onChange={set('phone')} /></Field></div>
          <Field label="지원 동기" hint="500자 이내"><Textarea required maxLength={500} value={f.motive} onChange={set('motive')} /></Field>
          <div className="hp" aria-hidden="true"><label>웹사이트<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label></div>
          <label className="check"><input type="checkbox" required checked={f.consent} onChange={set('consent')} /><span>[필수] 개인정보 수집·이용에 동의합니다. 수집 항목: 이름·학번·학과·연락처·지원동기 / 목적: 입부 심사 / 보관: 모집 종료 후 6개월 후 파기</span></label>
          {err && <div className="alert alert--danger" role="alert">{err}</div>}
          <Button variant="primary" size="lg" type="submit" disabled={busy}>{busy ? '제출 중…' : '신청하기'}</Button>
        </form>)}
    </>
  )
}

export function Login() {
  const { login } = useAuth()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [u, setU] = useState(''); const [p, setP] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const next = sp.get('next')
  const safe = next && next.startsWith('/') && !next.startsWith('//') ? next : '/' // open redirect 방지
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await login(u, p); nav(safe, { replace: true }) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="auth">
      <Card className="auth__card">
        <h1>로그인</h1><p className="muted" style={{ marginBottom: 'var(--s-5)' }}>{next ? '이 페이지는 로그인이 필요합니다.' : 'MJSEC 부원·졸업생 전용 영역에 접속합니다.'}</p>
        <form className="stack" onSubmit={submit}>
          <Field label="아이디"><Input autoFocus autoComplete="username" required value={u} onChange={(e) => setU(e.target.value)} /></Field>
          <Field label="비밀번호"><Input type="password" autoComplete="current-password" required value={p} onChange={(e) => setP(e.target.value)} /></Field>
          {err && <div className="alert alert--danger" role="alert">{err}</div>}
          <Button variant="primary" size="lg" block type="submit" disabled={busy}>{busy ? '확인 중…' : '로그인'}</Button>
        </form>
        <p className="muted" style={{ marginTop: 'var(--s-4)', fontSize: 'var(--fs-sm)' }}>아직 계정이 없나요? <Link to={next ? `/signup?next=${encodeURIComponent(safe)}` : '/signup'}>회원가입</Link></p>
        <div className="demo"><div style={{ marginBottom: 4 }}>로컬 데모 계정 (클릭하면 입력)</div>
          {[['president', 'president1234', '회장'], ['vice', 'vice1234', '부회장'], ['admin', 'admin1234', '운영진'], ['member', 'member1234', '정회원'], ['member2', 'member1234', '준회원'], ['member3', 'member1234', '신입부원'], ['alumni', 'alumni1234', '졸업생 · 부여된 권한만']].map(([a, b, c]) => <div key={a}><button type="button" onClick={() => { setU(a); setP(b) }}>{a} / {b}</button> <span className="faint">· {c}</span></div>)}</div>
      </Card>
    </div>
  )
}

export function Signup() {
  const { signup } = useAuth()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [done, setDone] = useState(false)
  const [f, setF] = useState({ name: '', studentNo: '', username: '', password: '', password2: '', consent: false, website: '' })
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const next = sp.get('next')
  const safe = next && next.startsWith('/') && !next.startsWith('//') ? next : '/' // open redirect 방지
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (f.password !== f.password2) return setErr('비밀번호 확인이 일치하지 않습니다.')
    setBusy(true)
    try { await signup(f); setDone(true) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (done) {
    return (
      <div className="auth"><Card className="auth__card">
        <div className="signup-done"><Icon name="check" size={28} /></div>
        <h1>가입 신청이 접수되었습니다</h1>
        <p className="muted" style={{ marginBottom: 'var(--s-5)' }}>운영진이 승인하면 로그인할 수 있습니다. 승인된 학기부터 <b>신입부원</b>으로 시작합니다. 승인 전에는 로그인이 되지 않아요.</p>
        <Button variant="primary" block to="/">홈으로</Button>
      </Card></div>
    )
  }
  return (
    <div className="auth">
      <Card className="auth__card auth__card--wide">
        <h1>회원가입</h1>
        <p className="muted" style={{ marginBottom: 'var(--s-4)' }}>가입 신청 후 <b>운영진이 승인</b>하면 로그인할 수 있습니다. 승인된 학기부터 <b>신입부원</b>으로 시작하고, 학기가 지날수록 등급이 올라갑니다.</p>
        <ul className="gradeflow" aria-label="등급 안내">
          <li><Tag tone="warning">신입부원</Tag><span>가입한 학기</span></li>
          <li><Tag tone="info">준회원</Tag><span>다음 학기</span></li>
          <li><Tag tone="success">정회원</Tag><span>그다음 학기부터</span></li>
        </ul>
        <form className="stack" onSubmit={submit}>
          <div className="grid grid--2">
            <Field label="이름"><Input autoFocus required maxLength={20} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
            <Field label="학번" hint="숫자 8자리"><Input required inputMode="numeric" maxLength={8} placeholder="60221234" value={f.studentNo} onChange={set('studentNo')} /></Field>
          </div>
          <Field label="아이디" hint="영문 소문자로 시작, 4~20자 (소문자·숫자·_)"><Input required maxLength={20} autoComplete="username" value={f.username} onChange={set('username')} /></Field>
          <div className="grid grid--2">
            <Field label="비밀번호" hint="영문+숫자 8자 이상"><Input type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
            <Field label="비밀번호 확인"><Input type="password" required autoComplete="new-password" value={f.password2} onChange={set('password2')} /></Field>
          </div>
          <div className="hp" aria-hidden="true"><label>웹사이트<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label></div>
          <label className="check"><input type="checkbox" required checked={f.consent} onChange={set('consent')} /><span>[필수] 개인정보 수집·이용에 동의합니다. 수집 항목: 이름·학번·아이디·프로필 사진(선택) / 목적: 회원 식별·등급 산정 / 보관: 탈퇴 시까지</span></label>
          {err && <div className="alert alert--danger" role="alert">{err}</div>}
          <Button variant="primary" size="lg" block type="submit" disabled={busy}>{busy ? '신청 중…' : '가입 신청하기'}</Button>
        </form>
        <p className="muted" style={{ marginTop: 'var(--s-4)', fontSize: 'var(--fs-sm)' }}>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
      </Card>
    </div>
  )
}

function ProfileForm({ user, refresh }) {
  const toast = useToast()
  const [f, setF] = useState({ dept: user.dept || '', bio: user.bio || '', github: user.github ? user.github.replace('https://github.com/', '') : '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.updateProfile(f); await refresh(); toast('프로필을 저장했습니다') } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) }
  }
  return (
    <Card>
      <h3 style={{ marginBottom: 'var(--s-4)' }}>프로필 편집</h3>
      <form className="stack" onSubmit={save}>
        <div className="grid grid--2">
          <Field label="이름" hint="이름·학번 변경은 운영진에게 요청하세요"><Input value={user.name} disabled readOnly /></Field>
          <Field label="학과"><Input maxLength={30} value={f.dept} onChange={set('dept')} placeholder="예: 정보보호학과" /></Field>
        </div>
        <Field label="한줄소개" hint={`${f.bio.length}/100`}><Input maxLength={100} value={f.bio} onChange={set('bio')} placeholder="관심 분야나 하고 싶은 말" /></Field>
        <Field label="GitHub" hint="아이디만 입력해도 됩니다"><Input maxLength={60} value={f.github} onChange={set('github')} placeholder="github-id" autoComplete="off" /></Field>
        <div><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : '저장'}</Button></div>
      </form>
    </Card>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [f, setF] = useState({ current: '', next: '', next2: '' })
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); setErr('')
    if (f.next !== f.next2) return setErr('새 비밀번호 확인이 일치하지 않습니다.')
    setBusy(true)
    try { await api.changePassword({ current: f.current, next: f.next }); setF({ current: '', next: '', next2: '' }); toast('비밀번호를 변경했습니다') } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <Card>
      <h3 style={{ marginBottom: 'var(--s-4)' }}>비밀번호 변경</h3>
      <form className="stack" onSubmit={save}>
        <Field label="현재 비밀번호"><Input type="password" required autoComplete="current-password" value={f.current} onChange={set('current')} /></Field>
        <div className="grid grid--2">
          <Field label="새 비밀번호" hint="영문+숫자 8자 이상"><Input type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={f.next} onChange={set('next')} /></Field>
          <Field label="새 비밀번호 확인"><Input type="password" required autoComplete="new-password" value={f.next2} onChange={set('next2')} /></Field>
        </div>
        {err && <div className="alert alert--danger" role="alert">{err}</div>}
        <div><Button type="submit" disabled={busy}>{busy ? '변경 중…' : '비밀번호 변경'}</Button></div>
      </form>
    </Card>
  )
}

export function Me() {
  const { user, refresh } = useAuth()
  const toast = useToast()
  const fileRef = useRef()
  const [busy, setBusy] = useState(false)
  const g = gradeOf(user)
  const nx = nextGrade(user)
  const isAlumni = user.role === 'alumni'
  const granted = ALUMNI_FEATURES.filter((x) => user.grants?.includes(x.key))
  const pick = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setBusy(true)
    try { const data = await resizeProfilePhoto(file); await api.updateProfile({ photo: data }); await refresh(); toast('프로필 사진이 변경되었습니다') } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) }
  }
  const remove = async () => { setBusy(true); try { await api.updateProfile({ photo: null }); await refresh(); toast('프로필 사진을 삭제했습니다') } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) } }
  return (
    <>
      <PageHead eyebrow="My page" title="내 정보" />
      <div className="container section stack" style={{ maxWidth: 640 }}>
        <Card className="row" style={{ gap: 'var(--s-5)', alignItems: 'flex-start' }}>
          <div className="me-photo">
            <Avatar userId={user.id} name={user.name} photo={user.photo || null} size={96} />
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            <div className="row" style={{ gap: 'var(--s-2)', marginTop: 'var(--s-3)' }}>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>{user.photo ? '사진 변경' : '사진 올리기'}</Button>
              {user.photo && <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>삭제</Button>}
            </div>
            <div className="faint" style={{ fontSize: 'var(--fs-xs)', marginTop: 4 }}>JPG·PNG·WEBP, 5MB 이하</div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ fontSize: 'var(--fs-xl)' }}>{user.name}</h2>
            <div className="row" style={{ marginTop: 6 }}><Tag tone={g.tone || undefined}>{postLabel(user)}</Tag>{honorTags(user).map((h) => <Tag key={h} tone="accent">{h}</Tag>)}<Tag>{user.gen}기</Tag><span className="faint mono" style={{ fontSize: 'var(--fs-xs)' }}>{user.studentNo}</span></div>
            {(user.dept || user.bio || user.github) && <div style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)' }}>
              {user.dept && <div className="muted">{user.dept}</div>}
              {user.bio && <div>{user.bio}</div>}
              {user.github && <a href={user.github} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: 6, marginTop: 4 }}><Icon name="github" size={14} />{user.github.replace('https://github.com/', '')}</a>}
            </div>}
            <p className="muted" style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)' }}>
              {user.role === 'member' && <>가입 {semesterLabel(semesterIndex(user.joinedAt))} · 현재 {g.semester}번째 학기입니다.{nx ? ` ${nx.at}부터 ${nx.label}이 됩니다.` : ''}</>}
              {user.post === 'president' && `${user.presidentTerm}기 회장 — 운영진 권한을 모두 갖고, 부회장 임명과 회장 권한 위임을 할 수 있습니다.`}
              {user.post === 'vice' && '부회장 — 운영진 권한을 모두 갖고, 운영진 권한을 부여·회수할 수 있습니다.'}
              {user.role === 'admin' && !user.post && '운영진 계정은 가입 학기와 관계없이 별도 등급입니다.'}
              {user.role !== 'admin' && honorTags(user).length > 0 && `${honorTags(user).join(', ')}을 지낸 선배입니다.`}
              {isAlumni && '졸업생 계정은 운영진이 부여한 기능만 사용할 수 있습니다.'}
            </p>
          </div>
        </Card>
        <ProfileForm user={user} refresh={refresh} />
        <PasswordForm />
        {isAlumni && (
          <Card>
            <h3 style={{ marginBottom: 'var(--s-3)' }}>부여된 권한</h3>
            {granted.length ? <div className="row row--wrap" style={{ gap: 'var(--s-2)' }}>{granted.map((x) => <Tag key={x.key} tone="accent">{x.label}</Tag>)}</div> : <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>부여된 권한이 없습니다. 필요하면 운영진에게 요청하세요.</p>}
          </Card>
        )}
        {!isAlumni && <div className="grid grid--2"><Card to={`${LMS_BASE}/study`}><h3>내 스터디</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>참여 중인 스터디와 과제 현황</p></Card><Card to={`${LMS_BASE}/library`}><h3>자료실</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>학습 자료 둘러보기</p></Card></div>}
      </div>
    </>
  )
}

const ROLE_LABEL = { member: '부원', alumni: '졸업생', admin: '운영진' }

function GrantModal({ u, onClose, onSaved }) {
  const toast = useToast()
  const [sel, setSel] = useState(new Set(u.grants || []))
  const [busy, setBusy] = useState(false)
  const flip = (k) => { const n = new Set(sel); n.has(k) ? n.delete(k) : n.add(k); setSel(n) }
  const save = async () => { setBusy(true); try { await api.setGrants(u.id, [...sel]); toast('졸업생 권한을 저장했습니다'); onSaved() } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) } }
  return (
    <Modal title={`${u.name} 졸업생 권한`} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" disabled={busy} onClick={save}>저장</Button></>}>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>체크한 기능만 사용할 수 있습니다. 체크하지 않은 기능은 접근이 차단됩니다.</p>
      <div className="stack" style={{ gap: 'var(--s-3)' }}>{ALUMNI_FEATURES.map((x) => <label key={x.key} className="check"><input type="checkbox" checked={sel.has(x.key)} onChange={() => flip(x.key)} /><span>{x.label}</span></label>)}</div>
    </Modal>
  )
}

// 회장 전용: 부회장 임명/해임 + 회장 권한 위임(버튼 한 번으로 모든 권한 이양)
function PresidentPanel({ users, self, onChanged }) {
  const toast = useToast(); const nav = useNavigate(); const { refresh } = useAuth()
  const others = users.filter((u) => u.id !== self.id)
  const vice = users.find((u) => u.post === 'vice')
  const [viceId, setViceId] = useState('')
  const [to, setTo] = useState('')
  const [term, setTerm] = useState(String((self.presidentTerm || 0) + 1))
  const [former, setFormer] = useState('alumni')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const label = (u) => `${u.name} · ${postLabel(u)} · ${u.gen}기`
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast(ok); setViceId(''); onChanged() } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) } }
  const transfer = async () => {
    setBusy(true)
    try {
      await api.transferPresidency(to, { term, formerRole: former })
      toast(`회장 권한을 위임했습니다. ${term}기 회장으로 프로필에 남습니다.`)
      nav('/me'); await refresh() // 권한이 사라졌으니 관리 화면을 떠난 뒤 세션 갱신
    } catch (x) { toast(x.message, 'danger'); setBusy(false) }
  }
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <Card>
        <h3 style={{ marginBottom: 'var(--s-2)' }}>부회장 임명</h3>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>부회장은 운영진 권한을 모두 갖고, 운영진 권한을 부여·회수할 수 있습니다. 임명하면 자동으로 운영진이 됩니다. (한 명)</p>
        {vice && <div className="row row--between" style={{ marginBottom: 'var(--s-4)' }}><span>현재 부회장: <b>{vice.name}</b></span><Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => api.appointVice(null), '부회장을 해임했습니다(운영진으로 남음)')}>해임</Button></div>}
        <div className="row" style={{ gap: 'var(--s-3)' }}>
          <Select value={viceId} onChange={(e) => setViceId(e.target.value)} aria-label="부회장 후보"><option value="">{vice ? '다른 사람으로 교체…' : '부회장으로 임명할 사람…'}</option>{others.filter((u) => u.post !== 'vice').map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}</Select>
          <Button variant="primary" disabled={!viceId || busy} onClick={() => run(() => api.appointVice(viceId), '부회장으로 임명했습니다')}>임명</Button>
        </div>
      </Card>
      <Card className="danger-zone">
        <h3 style={{ marginBottom: 'var(--s-2)' }}>회장 권한 위임</h3>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>졸업하거나 다음 회장에게 넘길 때 사용합니다. 버튼 한 번으로 <b>모든 권한이 즉시 새 회장에게 이양</b>되고, 나는 <b>{term || '?'}기 회장</b> 직함만 프로필에 남습니다.</p>
        <div className="stack">
          <Field label="다음 회장"><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">선택…</option>{others.map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}</Select></Field>
          <div className="grid grid--2">
            <Field label="내 회장 기수" hint="프로필에 'N기 회장'으로 남습니다"><Input type="number" min={1} max={99} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
            <Field label="위임 후 내 신분"><Select value={former} onChange={(e) => setFormer(e.target.value)}><option value="alumni">졸업생 (부여된 권한만)</option><option value="member">부원으로 남기</option></Select></Field>
          </div>
          <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /><span>위임하면 즉시 모든 권한을 잃으며, 되돌리려면 새 회장이 다시 위임해야 한다는 것을 확인했습니다.</span></label>
          <div><Button variant="primary" disabled={!to || !sure || busy} onClick={transfer}>{busy ? '위임 중…' : '회장 권한 위임'}</Button></div>
        </div>
      </Card>
    </div>
  )
}

export function Admin() {
  const toast = useToast()
  const { user: self } = useAuth()
  const [tab, setTab] = useState('signups')
  const [grantFor, setGrantFor] = useState(null)
  const users = useAsync(() => api.users(), [])
  const signups = useAsync(() => api.pendingSignups(), [])
  const pend = useAsync(() => api.pendingAlumni(), [])
  const apps = useAsync(() => api.applications(), [])
  const src = useAsync(() => api.sources(), [])
  const nSign = signups.data?.length || 0
  const leader = isLeader(self), top = isTop(self)
  const tabs = [['signups', `가입 승인${nSign ? ` (${nSign})` : ''}`], ['users', '사용자·등급'], ['alumni', '선배글 승인'], ['recruit', '입부 신청'], ['news', '뉴스 소스']]
  if (top) tabs.push(['president', '회장 메뉴'])
  const changeRole = async (u, role) => {
    try { await api.setRole(u.id, role); toast(role === 'alumni' ? '졸업생으로 전환했습니다. 이용 가능한 기능을 지정하세요.' : '등급이 변경되었습니다'); users.reload(); if (role === 'alumni') setGrantFor({ ...u, role, grants: ['alumniWrite'] }) } catch (x) { toast(x.message, 'danger') }
  }
  return (
    <>
      <PageHead eyebrow="Admin" title="운영진 관리" />
      <div className="container section--tight" style={{ paddingTop: 'var(--s-5)' }}>
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'signups' && signups.data && (signups.data.length ? <>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>승인하면 부원이 되고, 승인한 학기가 가입 학기(신입부원)로 기록됩니다. 거절한 신청은 같은 정보로 다시 신청할 수 있습니다.</p>
          <Table head={['이름', '학번', '아이디', '신청일', '']}>{signups.data.map((u) => <tr key={u.id}><td>{u.name}</td><td className="mono">{u.studentNo}</td><td className="mono">{u.username}</td><td className="muted">{fmtDate(u.requestedAt)}</td><td className="row" style={{ gap: 'var(--s-2)' }}>
            <Button size="sm" variant="primary" onClick={async () => { try { await api.signupDecide(u.id, true); toast(`${u.name} 님을 승인했습니다`); signups.reload(); users.reload() } catch (x) { toast(x.message, 'danger'); signups.reload() } }}>승인</Button>
            <Button size="sm" variant="outline" onClick={async () => { try { await api.signupDecide(u.id, false); toast('거절했습니다'); signups.reload() } catch (x) { toast(x.message, 'danger'); signups.reload() } }}>거절</Button></td></tr>)}</Table>
        </> : <EmptyState icon="check" title="대기 중인 가입 신청이 없습니다">/signup 에서 신청하면 여기에 표시됩니다.</EmptyState>)}
        {tab === 'users' && users.data && <>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>부원 등급(신입부원·준회원·정회원)은 가입 학기로 자동 계산됩니다. 운영진 권한 부여·회수는 회장·부회장만 할 수 있습니다. 졸업생으로 전환한 계정은 아래에서 지정한 기능만 사용할 수 있습니다.</p>
          <Table head={['이름', '아이디', '기수', '가입', '등급', '권한(역할)', '졸업생 권한']}>{users.data.map((u) => { const g = gradeOf(u); return <tr key={u.id}><td><span className="row" style={{ gap: 'var(--s-2)' }}><Avatar userId={u.id} name={u.name} photo={u.photo || null} />{u.name}</span></td><td className="mono">{u.username}</td><td>{u.gen}기</td><td className="muted">{semesterLabel(semesterIndex(u.joinedAt))}</td><td><Tag tone={g.tone || undefined}>{postLabel(u)}</Tag>{honorTags(u).map((h) => <Tag key={h}>{h}</Tag>)}</td><td style={{ width: 140 }}><Select value={u.role} disabled={u.id === self.id || u.post === 'president' || (u.post === 'vice' && !top) || (u.role === 'admin' && !leader)} title={u.post === 'president' ? '회장은 [회장 권한 위임]으로만 바뀝니다' : undefined} aria-label={`${u.name} 권한`} onChange={(e) => changeRole(u, e.target.value)}>{Object.entries(ROLE_LABEL).filter(([k]) => k !== 'admin' || leader || u.role === 'admin').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></td><td>{u.role === 'alumni' ? <Button size="sm" variant="outline" onClick={() => setGrantFor(u)}>권한 {u.grants?.length || 0}개</Button> : <span className="faint">-</span>}</td></tr> })}</Table>
        </>}
        {tab === 'president' && top && users.data && <PresidentPanel users={users.data} self={self} onChanged={() => users.reload()} />}
        {grantFor && <GrantModal u={grantFor} onClose={() => setGrantFor(null)} onSaved={() => { setGrantFor(null); users.reload() }} />}
        {tab === 'alumni' && pend.data && (pend.data.length ? <Table head={['제목', '작성자', '작성일', '']}>{pend.data.map((a) => <tr key={a.id}><td><Link to={`${LMS_BASE}/alumni/${a.id}`}>{a.title}</Link></td><td>{a.author}</td><td>{fmtDate(a.createdAt)}</td><td className="row"><Button size="sm" variant="primary" onClick={async () => { await api.alumniApprove(a.id, 'approved'); toast('승인됨'); pend.reload() }}>승인</Button></td></tr>)}</Table> : <EmptyState icon="check" title="대기 중인 글이 없습니다" />)}
        {tab === 'recruit' && apps.data && (apps.data.length ? <Table head={['이름', '학번', '학과', '동기', '상태']}>{apps.data.map((a) => <tr key={a.id}><td>{a.name}</td><td className="mono">{a.studentNo}</td><td>{a.dept}</td><td className="muted">{a.motive.slice(0, 40)}</td><td style={{ width: 140 }}><Select value={a.status} onChange={async (e) => { await api.setApplication(a.id, e.target.value); apps.reload() }}><option value="received">접수</option><option value="pass">합격</option><option value="fail">불합격</option></Select></td></tr>)}</Table> : <EmptyState title="접수된 신청이 없습니다">/recruit 에서 신청하면 여기에 표시됩니다.</EmptyState>)}
        {tab === 'news' && src.data && <div className="stack" style={{ maxWidth: 520 }}>{src.data.map((s) => <Card key={s.key} className="row row--between"><span>{s.name}</span><Button size="sm" variant={s.on ? 'primary' : 'outline'} onClick={async () => { await api.toggleSource(s.key); src.reload(); toast('저장됨 — 새로고침하면 뉴스바에 반영됩니다') }}>{s.on ? 'ON' : 'OFF'}</Button></Card>)}</div>}
      </div>
    </>
  )
}

export function ErrorPage({ code = 404 }) {
  const m = { 404: ['페이지를 찾을 수 없습니다', '주소가 바뀌었거나 삭제된 페이지입니다.'], 403: ['접근 권한이 없습니다', '이 영역은 현역 부원(또는 운영진)만 볼 수 있습니다.'] }[code]
  return <div className="container error-page"><div className="big">{code}</div><h1 style={{ fontSize: 'var(--fs-2xl)', marginBottom: 'var(--s-3)' }}>{m[0]}</h1><p>{m[1]}</p><Button variant="primary" to="/">홈으로</Button></div>
}
