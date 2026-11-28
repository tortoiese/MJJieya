import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE } from '../config/nav.js'
import { Button, Card, EmptyState, Field, Icon, Input, Markdown, PageHead, Select, Skeleton, Table, Tag, Textarea, fmtDate, useAsync, useToast } from '../components/ui/index.jsx'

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
        <div className="demo"><div style={{ marginBottom: 4 }}>로컬 데모 계정 (클릭하면 입력)</div>
          {[['admin', 'admin1234'], ['member', 'member1234'], ['member2', 'member1234'], ['member3', 'member1234'], ['alumni', 'alumni1234']].map(([a, b]) => <div key={a}><button type="button" onClick={() => { setU(a); setP(b) }}>{a} / {b}</button></div>)}</div>
      </Card>
    </div>
  )
}

export function Me() {
  const { user } = useAuth()
  const roleName = { admin: '운영진', member: '현역 부원', alumni: '졸업생' }[user.role]
  return (
    <>
      <PageHead eyebrow="My page" title="내 정보" />
      <div className="container section stack" style={{ maxWidth: 640 }}>
        <Card className="row" style={{ gap: 'var(--s-5)' }}><span className="avatar" style={{ width: 64, height: 64, fontSize: 24 }}>{user.name[0]}</span>
          <div><h2 style={{ fontSize: 'var(--fs-xl)' }}>{user.name}</h2><div className="row" style={{ marginTop: 6 }}><Tag tone="accent">{roleName}</Tag><Tag>{user.gen}기</Tag><span className="faint mono" style={{ fontSize: 'var(--fs-xs)' }}>{user.studentNo}</span></div></div></Card>
        <div className="grid grid--2"><Card to={`${LMS_BASE}/study`}><h3>내 스터디</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>참여 중인 스터디와 과제 현황</p></Card><Card to={`${LMS_BASE}/library`}><h3>자료실</h3><p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>학습 자료 둘러보기</p></Card></div>
      </div>
    </>
  )
}

export function Admin() {
  const toast = useToast()
  const [tab, setTab] = useState('users')
  const users = useAsync(() => api.users(), [])
  const pend = useAsync(() => api.pendingAlumni(), [])
  const apps = useAsync(() => api.applications(), [])
  const src = useAsync(() => api.sources(), [])
  const tabs = [['users', '사용자·역할'], ['alumni', '선배글 승인'], ['recruit', '입부 신청'], ['news', '뉴스 소스']]
  return (
    <>
      <PageHead eyebrow="Admin" title="운영진 관리" />
      <div className="container section--tight" style={{ paddingTop: 'var(--s-5)' }}>
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'users' && users.data && <Table head={['이름', '아이디', '기수', '역할']}>{users.data.map((u) => <tr key={u.id}><td>{u.name}</td><td className="mono">{u.username}</td><td>{u.gen}기</td><td style={{ width: 160 }}><Select value={u.role} onChange={async (e) => { await api.setRole(u.id, e.target.value); toast('역할이 변경되었습니다'); users.reload() }}><option value="member">member</option><option value="alumni">alumni</option><option value="admin">admin</option></Select></td></tr>)}</Table>}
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
