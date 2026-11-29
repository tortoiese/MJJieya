import { useEffect, useRef, useState } from 'react'
import { UserAvatar, UserLink } from '../components/Profile.jsx'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { LMS_BASE } from '../config/nav.js'
import { ALUMNI_FEATURES, GRADES, assignableGrades, gradeOf, honorTags, isLeader, isTop, nextGrade, postLabel, rankOf, recruitGen, semesterLabel, semesterIndex } from '../config/grade.js'
import { resizeProfilePhoto } from '../lib/upload.js'
import { Avatar, Button, Card, EmptyState, ImageGallery, ImagePicker, Modal, PhotoWall, Field, Icon, Input, Markdown, PageHead, Select, Skeleton, Table, Tag, Textarea, fmtDate, useAsync, useToast } from '../components/ui/index.jsx'

export function About() {
  const { user, role } = useAuth()
  const { loading, data: a } = useAsync(() => api.aboutGet(), [])
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') === 'gallery' ? 'gallery' : 'intro'
  const leader = isLeader(user)
  return (
    <>
      <PageHead eyebrow="About" title="MJSEC 소개" action={leader && tab === 'intro' && <Button variant="outline" to="/about/edit"><Icon name="edit" size={14} />소개 수정</Button>}>{a?.headline || ' '}</PageHead>
      <div className="container section">
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-6)' }}>{[['intro', '소개'], ['gallery', '활동 사진']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setSp(k === 'intro' ? {} : { tab: k })}>{l}</button>)}</div>
        {tab === 'gallery' ? <ActivityGallery user={user} role={role} /> : loading || !a ? <Skeleton h={160} /> : (
          <>
            <div className="about-grid">{a.values.map((v, i) => <Card key={i} className="value"><b>{String(i + 1).padStart(2, '0')}</b><div><h3 style={{ marginBottom: 6 }}>{v.title}</h3><p className="muted">{v.desc}</p></div></Card>)}</div>
            {a.fields.length > 0 && (
              <div style={{ marginTop: 'var(--s-7)' }}>
                <h2 style={{ fontSize: 'var(--fs-2xl)', marginBottom: 'var(--s-4)' }}>활동 분야</h2>
                <div className="row row--wrap">{a.fields.map((t) => <Tag key={t} tone="accent">{t}</Tag>)}</div>
              </div>)}
            {(a.body || a.images?.length > 0) && (
              <div style={{ marginTop: 'var(--s-7)' }}>
                <h2 style={{ fontSize: 'var(--fs-2xl)', marginBottom: 'var(--s-4)' }}>동아리 이야기</h2>
                {a.body && <Markdown text={a.body} />}<ImageGallery images={a.images} />
              </div>)}
            {leader && a.updatedAt && <p className="faint" style={{ marginTop: 'var(--s-6)', fontSize: 'var(--fs-xs)' }}>마지막 수정 {a.updatedBy} · {fmtDate(a.updatedAt)}</p>}
          </>)}
        {!user && <div className="cta-band" style={{ marginTop: 'var(--s-8)' }}><h2>함께할 사람을 찾고 있어요</h2><p>경험은 필요 없습니다.</p><Button variant="primary" size="lg" to="/recruit">입부 신청</Button></div>}
      </div>
    </>
  )
}

// 활동 사진 탭: 동아리 활동 갤러리. 누구나 볼 수 있고, 부원이 마음껏 올린다.
function ActivityGallery({ user, role }) {
  const toast = useToast()
  const { loading, data, reload } = useAsync(() => api.galleryList(), [])
  const member = role === 'member' || role === 'admin'
  return loading && !data ? <Skeleton h={200} /> : (
    <>
      <p className="muted" style={{ marginBottom: 'var(--s-4)' }}>MJSEC의 활동 순간들{member ? ' — 사진을 여러 장 한꺼번에 올릴 수 있어요.' : '. 부원은 로그인하면 사진을 올릴 수 있어요.'} <span className="faint mono">{(data || []).length}장</span></p>
      <PhotoWall photos={data || []} canAdd={member} canDelete={(p) => role === 'admin' || p.authorId === user?.id}
        onAdd={async (d) => { await api.galleryAdd(d); reload() }}
        onDelete={async (p) => { try { await api.galleryDelete(p.id); reload() } catch (e) { toast(e.message, 'danger') } }}
        empty="아직 올라온 사진이 없어요. 첫 사진을 올려 보세요!" />
    </>
  )
}

// 소개 수정 (회장·부회장·창립자)
export function AboutEditor() {
  const { user } = useAuth()
  const nav = useNavigate(); const toast = useToast()
  const cur = useAsync(() => api.aboutGet(), [])
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (cur.data) setF({ headline: cur.data.headline, values: cur.data.values.map((v) => ({ ...v })), fields: cur.data.fields.join(', '), body: cur.data.body || '', images: cur.data.images || [] }) }, [cur.data])
  if (!isLeader(user)) return <div className="container section"><EmptyState icon="lock" title="수정 권한이 없습니다" action={<Button to="/about">소개로 돌아가기</Button>}>소개 수정은 회장·부회장·창립자만 할 수 있습니다.</EmptyState></div>
  if (!f) return <div className="container section"><Skeleton h={240} /></div>
  const setVal = (i, k) => (e) => setF({ ...f, values: f.values.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)) })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.aboutSave(f); toast('소개를 저장했습니다'); nav('/about') } catch (x) { toast(x.message, 'danger'); setBusy(false) }
  }
  return (
    <>
      <PageHead eyebrow="About" title="소개 수정">회장·부회장·창립자가 수정할 수 있어요. 저장하면 모든 방문자에게 바로 보입니다.</PageHead>
      <form className="container section stack" style={{ maxWidth: 760 }} onSubmit={submit}>
        <Field label="소개 문구" hint={`페이지 맨 위에 보입니다 · ${f.headline.length}/200`}><Textarea required maxLength={200} rows={2} value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} /></Field>
        <div className="field">
          <span className="field__label">핵심 가치 <span className="faint">(1~6개)</span></span>
          <div className="stack" style={{ gap: 'var(--s-3)' }}>
            {f.values.map((v, i) => (
              <div key={i} className="row" style={{ gap: 'var(--s-2)', alignItems: 'flex-start' }}>
                <span className="mono faint" style={{ width: 24, paddingTop: 10 }}>{String(i + 1).padStart(2, '0')}</span>
                <div style={{ width: 130 }}><Input aria-label={`가치 ${i + 1} 제목`} maxLength={20} value={v.title} onChange={setVal(i, 'title')} placeholder="제목" /></div>
                <div style={{ flex: 1 }}><Input aria-label={`가치 ${i + 1} 설명`} maxLength={120} value={v.desc} onChange={setVal(i, 'desc')} placeholder="한 줄 설명" /></div>
                <button type="button" className="icon-btn" aria-label={`가치 ${i + 1} 삭제`} disabled={f.values.length <= 1} onClick={() => setF({ ...f, values: f.values.filter((_, j) => j !== i) })}><Icon name="x" size={16} /></button>
              </div>))}
          </div>
          <div style={{ marginTop: 'var(--s-2)' }}><Button size="sm" variant="ghost" onClick={() => f.values.length < 6 && setF({ ...f, values: [...f.values, { title: '', desc: '' }] })}><Icon name="plus" size={14} />가치 추가</Button></div>
        </div>
        <Field label="활동 분야" hint="쉼표로 구분 · 최대 12개"><Input maxLength={300} value={f.fields} onChange={(e) => setF({ ...f, fields: e.target.value })} placeholder="웹 해킹, 리버싱, 포렌식" /></Field>
        <Field label="동아리 이야기 (Markdown, 선택)" hint="활동 소개, 역사, 문화 등 자유롭게"><Textarea style={{ minHeight: 220 }} maxLength={5000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <div className="field"><span className="field__label">사진 첨부 (선택)</span><ImagePicker value={f.images || []} onChange={(images) => setF({ ...f, images })} /></div>
        <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : '저장'}</Button><Button variant="ghost" onClick={() => nav(-1)}>취소</Button></div>
      </form>
    </>
  )
}

export function HallOfFame() {
  const { role } = useAuth()
  const { loading, data } = useAsync(() => api.hof(), [])
  const years = data ? [...new Set(data.map((h) => h.year))].sort((a, b) => b - a) : []
  return (
    <>
      <PageHead eyebrow="Hall of Fame" title="명예의 전당" action={role === 'admin' && <Button variant="primary" to="/hall-of-fame/new"><Icon name="plus" size={16} />기록 등록</Button>}>MJSEC 부원들이 만든 성과의 기록. 카드를 눌러 자세한 내용을 확인하세요.</PageHead>
      <div className="container section--tight">
        {loading ? <Skeleton h={200} /> : !data.length ? <EmptyState icon="trophy" title="등록된 기록이 없습니다">{role === 'admin' ? '오른쪽 위 [기록 등록]으로 첫 기록을 남겨 보세요.' : '곧 새로운 기록이 올라옵니다.'}</EmptyState> : (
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
  const { role } = useAuth()
  const nav = useNavigate(); const toast = useToast()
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
          <article className="card wiki__doc">{h.detail ? <Markdown text={h.detail} /> : <p className="faint">상세 내용이 아직 등록되지 않았습니다.</p>}<ImageGallery images={h.images} /></article>
          <aside className="stack">
            <Card className="hof-sum">
              <div className="hof__rank hof__rank--lg">{h.rank}</div>
              <dl className="stack" style={{ margin: 0, fontSize: 'var(--fs-sm)', gap: 'var(--s-2)', width: '100%' }}>
                {row('대회', h.event)}{row('연도', h.year)}{row('일시', h.date)}{row('주최', h.organizer)}{row('장소', h.place)}{row('팀', h.team)}
              </dl>
            </Card>
            <Card><h3 style={{ marginBottom: 'var(--s-3)' }}>팀원 {h.members.length}명</h3><div className="row row--wrap">{h.members.map((m) => <Tag key={m}>{m}</Tag>)}</div></Card>
            <Button variant="outline" to="/hall-of-fame"><Icon name="left" size={16} />목록으로</Button>
            {role === 'admin' && (
              <div className="row" style={{ gap: 'var(--s-2)' }}>
                <Button variant="primary" to={`/hall-of-fame/${h.id}/edit`}><Icon name="edit" size={14} />수정</Button>
                <Button variant="danger" onClick={async () => { if (confirm('이 기록을 삭제할까요?')) { try { await api.hofDelete(h.id); toast('삭제되었습니다'); nav('/hall-of-fame') } catch (e) { toast(e.message, 'danger') } } }}><Icon name="trash" size={14} />삭제</Button>
              </div>)}
          </aside>
        </div>
      </div>
    </>
  )
}

// 명예의 전당 등록/수정 (운영진 이상)
export function HofEditor({ edit = false }) {
  const { id } = useParams()
  const nav = useNavigate(); const toast = useToast()
  const cur = useAsync(() => (edit ? api.hofGet(id) : Promise.resolve(null)), [id, edit])
  const [f, setF] = useState({ year: String(new Date().getFullYear()), event: '', rank: '', team: '', members: '', desc: '', date: '', organizer: '', place: '', detail: '', images: [] })
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (cur.data) setF({ ...cur.data, year: String(cur.data.year), members: (cur.data.members || []).join(', '), images: cur.data.images || [] }) }, [cur.data])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try { const r = await api.hofSave({ ...f, id: edit ? id : undefined }); toast(edit ? '수정되었습니다' : '등록되었습니다'); nav(`/hall-of-fame/${r.id}`) } catch (x) { toast(x.message, 'danger'); setBusy(false) }
  }
  if (edit && cur.loading) return <div className="container section"><Skeleton h={40} w="50%" /></div>
  if (edit && !cur.data) return <div className="container section"><EmptyState icon="trophy" title="기록을 찾을 수 없습니다" action={<Button to="/hall-of-fame">목록으로</Button>} /></div>
  return (
    <>
      <PageHead eyebrow="Hall of Fame" title={edit ? '기록 수정' : '기록 등록'}>운영진 이상이 등록·수정할 수 있어요. 상세 내용은 Markdown을 지원합니다.</PageHead>
      <form className="container section stack" style={{ maxWidth: 760 }} onSubmit={submit}>
        <div className="grid grid--2">
          <Field label="대회·성과 이름"><Input required maxLength={80} value={f.event} onChange={set('event')} placeholder="예: 교내 CTF" /></Field>
          <div className="grid grid--2">
            <Field label="연도"><Input required type="number" min="2000" max="2100" value={f.year} onChange={set('year')} /></Field>
            <Field label="순위·성과"><Input required maxLength={20} value={f.rank} onChange={set('rank')} placeholder="2위 / 대상" /></Field>
          </div>
        </div>
        <div className="grid grid--2">
          <Field label="팀 이름" hint="선택"><Input maxLength={40} value={f.team} onChange={set('team')} /></Field>
          <Field label="팀원" hint="쉼표로 구분 · 최대 20명"><Input maxLength={400} value={f.members} onChange={set('members')} placeholder="김명지, 정하늘, 오서준" /></Field>
        </div>
        <Field label="한 줄 설명" hint="목록 카드에 보입니다 (200자)"><Input maxLength={200} value={f.desc} onChange={set('desc')} /></Field>
        <div className="grid grid--3">
          <Field label="일시" hint="선택"><Input maxLength={40} value={f.date} onChange={set('date')} placeholder="2026.05.17" /></Field>
          <Field label="주최" hint="선택"><Input maxLength={60} value={f.organizer} onChange={set('organizer')} /></Field>
          <Field label="장소" hint="선택"><Input maxLength={60} value={f.place} onChange={set('place')} /></Field>
        </div>
        <Field label="상세 내용 (Markdown)" hint="대회 개요, 성과, 후기 등"><Textarea style={{ minHeight: 240 }} maxLength={10000} value={f.detail} onChange={set('detail')} /></Field>
        <div className="field"><span className="field__label">사진 첨부 (선택)</span><ImagePicker value={f.images || []} onChange={(images) => setF({ ...f, images })} /></div>
        <div className="row"><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : edit ? '수정' : '등록'}</Button><Button variant="ghost" onClick={() => nav(-1)}>취소</Button></div>
      </form>
    </>
  )
}

export function Recruit() {
  const { apply, user } = useAuth()
  const [sp] = useSearchParams()
  const info = useAsync(() => api.recruitInfo(), [])
  const empty = { name: '', studentNo: '', dept: '', phone: '', motive: '', username: '', password: '', password2: '', consent: false, wikiConsent: false, website: '', intro: '', mbti: '', interests: '', region: '', likes: '', hobby: '', github: '' }
  const [f, setF] = useState(empty)
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const rounds = info.data?.rounds || []
  const open = rounds.filter((r) => r.status === 'open')
  const upcoming = rounds.filter((r) => r.status === 'upcoming')
  const round = open.find((r) => r.id === sp.get('round')) || open[0]
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (!/^\d{8}$/.test(f.studentNo)) return setErr('학번은 8자리 숫자입니다.')
    if (f.password !== f.password2) return setErr('비밀번호 확인이 일치하지 않습니다.')
    setBusy(true)
    try {
      const { intro, mbti, interests, region, likes, hobby, github, password2, ...rest } = f
      setRes(await apply({ ...rest, roundId: round.id, wiki: { intro, mbti, interests, region, likes, hobby, github } }))
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (res) {
    return (
      <div className="container section"><div className="narrow">
        {res.honeypot ? <EmptyState icon="check" title="접수되었습니다" action={<Button to="/">홈으로</Button>} />
          : res.joined ? <EmptyState icon="check" title="입부 신청이 완료되었습니다" action={<div className="row" style={{ gap: 'var(--s-3)', justifyContent: 'center' }}><Button variant="primary" to={`/wiki/${res.wikiPath}`}>내 위키 프로필 보기</Button><Button to={`${LMS_BASE}/notice`}>LMS 둘러보기</Button></div>}>{res.gen}기 부원으로 가입되어 <b>LMS 계정이 만들어졌고</b>, 작성한 프로필이 <b>{res.gen}기 위키에 바로 올라갔습니다.</b> 지금 로그인된 상태입니다.</EmptyState>
          : <EmptyState icon="check" title="입부 신청이 접수되었습니다" action={<Button to="/login">로그인 화면으로</Button>}>운영진이 합격 처리하면 계정이 활성화되고 {res.gen}기 위키에 프로필이 올라갑니다. 그때부터 작성한 아이디·비밀번호로 로그인할 수 있어요.</EmptyState>}
      </div></div>
    )
  }
  if (user) return <div className="container section"><div className="narrow"><EmptyState icon="check" title="이미 MJSEC 계정으로 로그인되어 있습니다" action={<Button to="/">홈으로</Button>}>입부 신청은 로그인하지 않은 상태에서 할 수 있어요.</EmptyState></div></div>
  return (
    <>
      <PageHead eyebrow="Recruit" title={round ? round.title : '입부 신청'}>{round ? `${round.gen}기 · 모집 기간 ${round.start} ~ ${round.end}` : ' '}</PageHead>
      {info.loading ? <div className="container section"><Skeleton h={200} /></div>
        : !round ? (
          <div className="container section"><EmptyState title="현재 모집 중인 공고가 없습니다">{upcoming.length ? `다음 모집: ${upcoming.map((r) => `${r.gen}기 (${r.start} ~ ${r.end})`).join(', ')}` : '다음 모집 때 만나요.'}</EmptyState></div>
        ) : (
          <form className="container section stack" style={{ maxWidth: 680 }} onSubmit={submit}>
            {open.length > 1 && <div className="row row--wrap" style={{ gap: 'var(--s-2)' }}>{open.map((r) => <Button key={r.id} size="sm" variant={r.id === round.id ? 'primary' : 'outline'} to={`/recruit?round=${r.id}`}>{r.gen}기</Button>)}</div>}
            {round.desc && <Card><Markdown text={round.desc} /></Card>}

            <h3 className="form-sec">1. 지원 정보</h3>
            <div className="grid grid--2"><Field label="이름"><Input required maxLength={20} autoComplete="name" value={f.name} onChange={set('name')} /></Field><Field label="학번" hint="숫자 8자리"><Input required inputMode="numeric" maxLength={8} placeholder="60xxxxxx" value={f.studentNo} onChange={set('studentNo')} /></Field></div>
            <div className="grid grid--2"><Field label="학과"><Input required maxLength={30} value={f.dept} onChange={set('dept')} /></Field><Field label="연락처" hint="위키에는 공개되지 않아요"><Input required type="tel" placeholder="010-0000-0000" value={f.phone} onChange={set('phone')} /></Field></div>
            <Field label="지원 동기" hint="500자 이내 · 위키에는 공개되지 않아요"><Textarea required maxLength={500} value={f.motive} onChange={set('motive')} /></Field>

            <h3 className="form-sec">2. LMS 계정 만들기</h3>
            <p className="muted" style={{ fontSize: 'var(--fs-sm)', margin: 0 }}>입부 신청과 동시에 동아리 LMS 계정이 만들어집니다. 여기서 정한 아이디·비밀번호로 로그인하세요.</p>
            <Field label="아이디" hint="영문 소문자로 시작, 4~20자 (소문자·숫자·_)"><Input required maxLength={20} autoComplete="username" value={f.username} onChange={set('username')} /></Field>
            <div className="grid grid--2">
              <Field label="비밀번호" hint="영문+숫자 8자 이상"><Input type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
              <Field label="비밀번호 확인"><Input type="password" required autoComplete="new-password" value={f.password2} onChange={set('password2')} /></Field>
            </div>

            <h3 className="form-sec">3. 위키 프로필 <Tag tone="accent">{round.gen}기 위키에 게시</Tag></h3>
            <p className="muted" style={{ fontSize: 'var(--fs-sm)', margin: 0 }}>{round.instant !== false ? '신청과 동시에' : '합격 처리되면'} {round.gen}기 위키 디렉터리에 아래 내용으로 프로필이 만들어집니다. 나중에 위키에서 직접 고칠 수 있어요.</p>
            <Field label="개요 (자기소개)" hint={`${f.intro.length}/300`}><Textarea required maxLength={300} value={f.intro} onChange={set('intro')} placeholder="나를 한두 문장으로 소개해 주세요" /></Field>
            <div className="grid grid--2">
              <Field label="MBTI" hint="선택"><Input maxLength={4} value={f.mbti} onChange={set('mbti')} placeholder="ENFP" /></Field>
              <Field label="사는 지역" hint="선택"><Input maxLength={20} value={f.region} onChange={set('region')} /></Field>
            </div>
            <Field label="관심 분야" hint="선택 · 예: 웹 해킹, 포렌식, 백엔드"><Input maxLength={80} value={f.interests} onChange={set('interests')} /></Field>
            <Field label="좋아하는 것 / 취향" hint="선택 · 한 줄에 하나씩, 최대 5개"><Textarea rows={3} value={f.likes} onChange={set('likes')} /></Field>
            <div className="grid grid--2">
              <Field label="취미" hint="선택"><Input maxLength={100} value={f.hobby} onChange={set('hobby')} /></Field>
              <Field label="GitHub" hint="선택 · 아이디만 입력해도 돼요"><Input maxLength={60} value={f.github} onChange={set('github')} autoComplete="off" /></Field>
            </div>

            <div className="hp" aria-hidden="true"><label>웹사이트<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label></div>
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={set('consent')} /><span>[필수] 개인정보 수집·이용에 동의합니다. 수집 항목: 이름·학번·학과·연락처·지원 동기·LMS 아이디 / 목적: 입부 심사 및 회원 관리 / 보관: 탈퇴 시까지</span></label>
            <label className="check"><input type="checkbox" required checked={f.wikiConsent} onChange={set('wikiConsent')} /><span>[필수] 이름·학과와 위 위키 프로필 내용이 <b>누구나 볼 수 있는 위키에 공개</b>되는 것에 동의합니다. (연락처·학번·지원 동기는 공개되지 않습니다)</span></label>
            {err && <div className="alert alert--danger" role="alert">{err}</div>}
            <Button variant="primary" size="lg" type="submit" disabled={busy}>{busy ? '신청 중…' : '입부 신청하기'}</Button>
          </form>)}
    </>
  )
}

// 첫 실행 설정(운영 빌드): 사용자가 없을 때 창립자 계정을 만든다
function SetupFounder() {
  const { refresh } = useAuth(); const nav = useNavigate(); const toast = useToast()
  const [f, setF] = useState({ username: '', name: '', studentNo: '', password: '' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await api.setupFounder(f); await refresh(); toast('창립자 계정을 만들었습니다'); nav('/', { replace: true }) } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  return (
    <div className="container" style={{ maxWidth: 440, padding: 'var(--s-9) 0' }}>
      <Card>
        <h1>처음 설정</h1><p className="muted" style={{ marginBottom: 'var(--s-5)' }}>아직 계정이 없습니다. 창립자 계정을 만들어 주세요. 이후 회장·운영진은 이 계정에서 지정합니다.</p>
        <form className="stack" onSubmit={submit}>
          <Field label="이름"><Input required maxLength={20} value={f.name} onChange={set('name')} /></Field>
          <Field label="학번" hint="숫자 8자리"><Input required inputMode="numeric" maxLength={8} value={f.studentNo} onChange={set('studentNo')} /></Field>
          <Field label="아이디" hint="영문 소문자로 시작 4~20자"><Input required autoComplete="username" maxLength={20} value={f.username} onChange={set('username')} /></Field>
          <Field label="비밀번호" hint="영문+숫자 8자 이상"><Input required type="password" autoComplete="new-password" minLength={8} maxLength={64} value={f.password} onChange={set('password')} /></Field>
          {err && <div className="alert alert--danger" role="alert">{err}</div>}
          <Button variant="primary" size="lg" block type="submit" disabled={busy}>{busy ? '만드는 중…' : '창립자 계정 만들기'}</Button>
        </form>
      </Card>
    </div>
  )
}

export function Login() {
  const setup = useAsync(() => api.needsSetup(), [])
  if (setup.data) return <SetupFounder />
  return <LoginForm />
}

function LoginForm() {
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
        <p className="muted" style={{ marginTop: 'var(--s-4)', fontSize: 'var(--fs-sm)' }}>아직 계정이 없나요? <Link to="/recruit">입부 신청</Link>을 하면 LMS 계정이 함께 만들어집니다.</p>
        {(!import.meta.env.PROD || import.meta.env.VITE_DEMO === '1') && <div className="demo"><div style={{ marginBottom: 4 }}>로컬 데모 계정 (클릭하면 입력)</div>
          {[['founder', 'founder1234', '창립자'], ['president', 'president1234', '회장'], ['vice', 'vice1234', '부회장'], ['admin', 'admin1234', '운영진'], ['member', 'member1234', '정회원'], ['member2', 'member1234', '준회원'], ['member3', 'member1234', '신입부원'], ['alumni', 'alumni1234', '졸업생 · 부여된 권한만']].map(([a, b, c]) => <div key={a}><button type="button" onClick={() => { setU(a); setP(b) }}>{a} / {b}</button> <span className="faint">· {c}</span></div>)}</div>}
      </Card>
    </div>
  )
}

function ProfileForm({ user, refresh }) {
  const toast = useToast()
  const [f, setF] = useState({ dept: user.dept || '', bio: user.bio || '', github: user.github ? user.github.replace('https://github.com/', '') : '', links: (user.links || []).map((l) => ({ ...l })) })
  const setLink = (i, k) => (e) => setF({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)) })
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
        <div className="field">
          <span className="field__label">링크 <span className="faint">(블로그·포트폴리오·SNS 등 최대 6개, http/https)</span></span>
          <div className="stack" style={{ gap: 'var(--s-2)' }}>
            {f.links.map((l, i) => (
              <div key={i} className="row" style={{ gap: 'var(--s-2)' }}>
                <div style={{ width: 130 }}><Input aria-label={`링크 ${i + 1} 이름`} maxLength={20} value={l.label} onChange={setLink(i, 'label')} placeholder="이름" /></div>
                <div style={{ flex: 1 }}><Input aria-label={`링크 ${i + 1} 주소`} maxLength={300} value={l.url} onChange={setLink(i, 'url')} placeholder="https://" autoComplete="off" /></div>
                <button type="button" className="icon-btn" aria-label={`링크 ${i + 1} 삭제`} onClick={() => setF({ ...f, links: f.links.filter((_, j) => j !== i) })}><Icon name="x" size={16} /></button>
              </div>))}
          </div>
          {f.links.length < 6 && <div style={{ marginTop: 'var(--s-2)' }}><Button size="sm" variant="ghost" onClick={() => setF({ ...f, links: [...f.links, { label: '', url: '' }] })}><Icon name="plus" size={14} />링크 추가</Button></div>}
        </div>
        <div><Button variant="primary" type="submit" disabled={busy}>{busy ? '저장 중…' : '저장'}</Button></div>
      </form>
    </Card>
  )
}

// 내 활동: 참여 중인 스터디·프로젝트·워게임 점수
function MyActivity() {
  const { loading, data: a } = useAsync(() => api.myActivity(), [])
  const ST = { mentor: '멘토', mentee: '멘티' }, PJ = { pm: 'PM', pl: 'PL', member: '팀원' }
  return (
    <Card>
      <h3 style={{ marginBottom: 'var(--s-4)' }}>내 활동</h3>
      {loading || !a ? <Skeleton h={80} /> : (
        <div className="stack" style={{ gap: 'var(--s-4)' }}>
          <div><h4 className="prof__sec" style={{ marginTop: 0 }}>내 스터디 <span className="faint mono">{a.studies.length}</span></h4>
            {a.studies.length ? <ul className="actlist">{a.studies.map((s) => <li key={s.id}><Link to={`${LMS_BASE}/study/${s.id}`}>{s.title}</Link><Tag>{ST[s.role] || s.role}</Tag>{s.status !== 'open' && <Tag tone="warning">종료</Tag>}</li>)}</ul> : <p className="faint" style={{ margin: 0 }}>참여 중인 스터디가 없어요. <Link to={`${LMS_BASE}/study`}>스터디 둘러보기</Link></p>}</div>
          <div><h4 className="prof__sec" style={{ marginTop: 0 }}>내 프로젝트 <span className="faint mono">{a.projects.length}</span></h4>
            {a.projects.length ? <ul className="actlist">{a.projects.map((p) => <li key={p.id}><Link to={`${LMS_BASE}/project/${p.id}`}>{p.title}</Link><Tag>{PJ[p.role] || p.role}</Tag>{p.status === 'done' && <Tag tone="warning">종료</Tag>}</li>)}</ul> : <p className="faint" style={{ margin: 0 }}>참여 중인 프로젝트가 없어요. <Link to={`${LMS_BASE}/project`}>프로젝트 보기</Link></p>}</div>
          <div><h4 className="prof__sec" style={{ marginTop: 0 }}>워게임</h4><p style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>풀이 <b>{a.wargame.solves}</b>문제 · <b>{a.wargame.points}</b>점 · <Link to={`${LMS_BASE}/wargame`}>워게임으로</Link></p></div>
        </div>)}
    </Card>
  )
}

// 회원 탈퇴(개인정보 파기)
function WithdrawCard() {
  const { logout } = useAuth(); const nav = useNavigate(); const toast = useToast()
  const [open, setOpen] = useState(false); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try { await api.withdrawMe(pw); toast('탈퇴 처리되었습니다. 개인정보가 삭제되었습니다.'); await logout?.(); nav('/', { replace: true }); setTimeout(() => location.reload(), 50) } catch (x) { toast(x.message, 'danger'); setBusy(false) }
  }
  return (
    <Card className="danger-zone">
      <h3 style={{ marginBottom: 'var(--s-2)' }}>회원 탈퇴</h3>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-3)' }}>이름·학번·연락처·학과·사진·링크·위키 프로필이 삭제되고, 쓴 글과 댓글은 “탈퇴한 회원”으로 남습니다. 되돌릴 수 없습니다.</p>
      {!open ? <Button variant="danger" onClick={() => setOpen(true)}>탈퇴하기</Button> : (
        <div className="row" style={{ gap: 'var(--s-2)', flexWrap: 'wrap' }}>
          <div style={{ width: 220 }}><Input type="password" autoComplete="current-password" placeholder="현재 비밀번호 확인" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <Button variant="danger" disabled={busy || !pw} onClick={() => { if (confirm('정말 탈퇴할까요? 되돌릴 수 없습니다.')) go() }}>{busy ? '처리 중…' : '탈퇴 확정'}</Button>
          <Button variant="ghost" onClick={() => { setOpen(false); setPw('') }}>취소</Button>
        </div>)}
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
        {user.mustChangePw && <div className="alert alert--danger" role="alert">임시 비밀번호로 로그인했습니다. 아래에서 비밀번호를 먼저 변경하세요. 변경 전에는 다른 기능을 쓸 수 없습니다.</div>}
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
            {(user.dept || user.bio || user.github || user.links?.length > 0) && <div style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)' }}>
              {user.dept && <div className="muted">{user.dept}</div>}
              {user.bio && <div>{user.bio}</div>}
              {user.github && <a href={user.github} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: 6, marginTop: 4 }}><Icon name="github" size={14} />{user.github.replace('https://github.com/', '')}</a>}
              {user.links?.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: 6, marginTop: 4 }}><Icon name="link" size={14} />{l.label}</a>)}
            </div>}
            <p className="muted" style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)' }}>
              {user.role === 'member' && <>가입 {semesterLabel(semesterIndex(user.joinedAt))} · 현재 {g.semester}번째 학기입니다.{nx ? ` ${nx.at}부터 ${nx.label}이 됩니다.` : ''}</>}
              {user.post === 'founder' && '창립자 — 회장과 동등한 최상위 권한을 갖습니다. 부회장 임명, 회장 지정, 운영진 권한 부여가 가능합니다.'}
              {user.post === 'president' && `${user.presidentTerm}기 회장 — 운영진 권한을 모두 갖고, 부회장 임명과 회장 권한 위임을 할 수 있습니다.`}
              {user.post === 'vice' && '부회장 — 운영진 권한을 모두 갖고, 운영진 권한을 부여·회수할 수 있습니다.'}
              {user.role === 'admin' && !user.post && '운영진 계정은 가입 학기와 관계없이 별도 등급입니다.'}
              {user.role !== 'admin' && honorTags(user).length > 0 && `${honorTags(user).join(', ')}을 지낸 선배입니다.`}
              {isAlumni && '졸업생 계정은 운영진이 부여한 기능만 사용할 수 있습니다.'}
            </p>
          </div>
        </Card>
        {user.mustChangePw && <PasswordForm />}
        {(user.role === 'member' || user.role === 'admin' || user.grants?.includes('study') || user.grants?.includes('project')) && !user.mustChangePw && <MyActivity />}
        <ProfileForm user={user} refresh={refresh} />
        {!user.mustChangePw && <PasswordForm />}
        <WithdrawCard />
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

// 회장·창립자 전용: 부회장 임명/해임 + 회장 위임(회장) / 회장 지정·교체(창립자)
// 창립자 권한 이전: 창립자는 변경·추방이 불가능한 계정이라, 졸업·탈취에 대비해 다른 계정에 창립자 권한을 넘길 수 있게 한다.
function FounderTransfer({ users, self, onDone }) {
  const toast = useToast(); const { refresh } = useAuth(); const [to, setTo] = useState('')
  const picks = users.filter((u) => u.id !== self.id && u.post !== 'president')
  return (
    <Card className="danger-zone" style={{ marginTop: 'var(--s-6)' }}>
      <h3 style={{ marginBottom: 'var(--s-2)' }}>창립자 권한 이전</h3>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-3)' }}>선택한 계정이 창립자가 되고, 나는 운영진이 됩니다. 창립자는 변경·추방할 수 없는 최상위 계정이므로 신중하게 선택하세요.</p>
      <div className="row" style={{ gap: 'var(--s-2)', flexWrap: 'wrap' }}>
        <div style={{ width: 240 }}><Select value={to} onChange={(e) => setTo(e.target.value)} aria-label="창립자가 될 계정"><option value="">계정 선택</option>{picks.map((u) => <option key={u.id} value={u.id}>{u.name} ({postLabel(u)})</option>)}</Select></div>
        <Button variant="danger" disabled={!to} onClick={async () => { if (!confirm('창립자 권한을 넘길까요? 되돌리려면 새 창립자가 다시 넘겨야 합니다.')) return; try { await api.transferFounder(to); toast('창립자 권한을 넘겼습니다'); await refresh(); onDone() } catch (x) { toast(x.message, 'danger') } }}>권한 넘기기</Button>
      </div>
    </Card>
  )
}

function PresidentPanel({ users, self, initialTo = '', onChanged }) {
  const toast = useToast(); const nav = useNavigate(); const { refresh } = useAuth()
  const isFounder = self.post === 'founder'
  const cur = users.find((u) => u.post === 'president') // 현재 회장
  const vice = users.find((u) => u.post === 'vice')
  const picks = users.filter((u) => u.id !== self.id && rankOf(u) < 3) // 창립자·회장은 대상이 아님
  const [viceId, setViceId] = useState('')
  const [to, setTo] = useState(initialTo)
  const [term, setTerm] = useState(String(((cur && cur.presidentTerm) || 0) + 1))
  const [former, setFormer] = useState('alumni')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const label = (u) => `${u.name} · ${postLabel(u)} · ${u.gen}기`
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast(ok); setViceId(''); onChanged() } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) } }
  const transfer = async () => {
    setBusy(true)
    try {
      await api.transferPresidency(to, { term, formerRole: former })
      if (isFounder) { toast(`${term}기 회장을 지정했습니다.`); setTo(''); setSure(false); setBusy(false); onChanged(); return }
      toast(`회장 권한을 위임했습니다. ${self.presidentTerm}기 회장 직함이 프로필에 남습니다.`)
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
          <Select value={viceId} onChange={(e) => setViceId(e.target.value)} aria-label="부회장 후보"><option value="">{vice ? '다른 사람으로 교체…' : '부회장으로 임명할 사람…'}</option>{picks.filter((u) => u.post !== 'vice').map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}</Select>
          <Button variant="primary" disabled={!viceId || busy} onClick={() => run(() => api.appointVice(viceId), '부회장으로 임명했습니다')}>임명</Button>
        </div>
      </Card>
      <Card className="danger-zone">
        <h3 style={{ marginBottom: 'var(--s-2)' }}>{isFounder ? '회장 지정 · 교체' : '회장 권한 위임'}</h3>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>
          {isFounder
            ? <>선택한 사람을 <b>{term || '?'}기 회장</b>으로 지정합니다. {cur ? <>현재 회장(<b>{cur.name}</b>)은 즉시 회장 권한을 잃고 <b>{cur.presidentTerm}기 회장</b> 직함만 프로필에 남습니다.</> : '현재 회장은 공석입니다.'}</>
            : <>졸업하거나 다음 회장에게 넘길 때 사용합니다. 버튼 한 번으로 <b>모든 권한이 즉시 새 회장에게 이양</b>되고, 나는 <b>{self.presidentTerm}기 회장</b> 직함만 프로필에 남습니다.</>}
        </p>
        <div className="stack">
          <Field label={isFounder ? '새 회장' : '다음 회장'}><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">선택…</option>{picks.map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}</Select></Field>
          <div className="grid grid--2">
            <Field label="새 회장의 기수" hint="기본값: 현재 회장 기수 + 1"><Input type="number" min={1} max={99} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
            {(!isFounder || cur) && <Field label={isFounder ? '기존 회장의 신분' : '위임 후 내 신분'}><Select value={former} onChange={(e) => setFormer(e.target.value)}><option value="alumni">졸업생 (부여된 권한만)</option><option value="member">부원으로 남기</option></Select></Field>}
          </div>
          <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /><span>{isFounder ? '기존 회장은 즉시 회장 권한을 잃고, 되돌리려면 다시 지정해야 한다는 것을 확인했습니다.' : '위임하면 즉시 모든 권한을 잃으며, 되돌리려면 새 회장이 다시 위임해야 한다는 것을 확인했습니다.'}</span></label>
          <div><Button variant="primary" disabled={!to || !sure || busy} onClick={transfer}>{busy ? '처리 중…' : isFounder ? '회장 지정' : '회장 권한 위임'}</Button></div>
        </div>
      </Card>
    </div>
  )
}

const APP_STATUS = { joined: ['가입 완료', 'success'], received: ['심사 대기', 'warning'], pass: ['합격', 'info'], fail: ['불합격', 'danger'], cancelled: ['취소됨', undefined] }
const ROUND_STATUS = { open: ['모집 중', 'success'], upcoming: ['모집 예정', 'info'], ended: ['기간 종료', undefined], closed: ['마감', undefined] }

function ApplicationDetail({ a, onClose }) {
  const w = a.wiki || {}
  return (
    <Modal title={`${a.name} 님의 입부 신청`} onClose={onClose} footer={<Button onClick={onClose}>닫기</Button>}>
      <dl className="dl">
        <dt>기수</dt><dd>{a.gen}기</dd><dt>학번 / 학과</dt><dd>{a.studentNo} · {a.dept}</dd><dt>연락처</dt><dd>{a.phone}</dd><dt>LMS 아이디</dt><dd className="mono">{a.username}</dd>
      </dl>
      <h4 style={{ margin: 'var(--s-4) 0 var(--s-2)' }}>지원 동기</h4><p style={{ whiteSpace: 'pre-wrap' }}>{a.motive}</p>
      <h4 style={{ margin: 'var(--s-4) 0 var(--s-2)' }}>위키 프로필</h4>
      <p style={{ whiteSpace: 'pre-wrap' }}>{w.intro}</p>
      <ul className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{w.mbti && <li>MBTI: {w.mbti}</li>}{w.interests && <li>관심분야: {w.interests}</li>}{w.region && <li>사는지역: {w.region}</li>}{w.hobby && <li>취미: {w.hobby}</li>}{(w.likes || []).map((x) => <li key={x}>좋아하는 것: {x}</li>)}{w.github && <li>GitHub: {w.github}</li>}</ul>
      {a.wikiPath && <p><Link to={`/wiki/${a.wikiPath}`}>게시된 위키 문서 보기 →</Link></p>}
    </Modal>
  )
}

// 입부 신청 심사 (운영진 이상). 즉시 가입 공고의 신청은 이미 가입된 상태이므로 '취소'만, 심사 후 가입 공고는 합격/불합격.
function ApplicationsPanel({ apps, rounds, onChanged }) {
  const toast = useToast()
  const [roundId, setRoundId] = useState('')
  const [detail, setDetail] = useState(null)
  const list = apps.filter((a) => !roundId || a.roundId === roundId)
  const act = async (a, status, msg, ask) => {
    if (ask && !confirm(ask)) return
    try { const r = await api.setApplication(a.id, status); toast(status === 'pass' ? `합격 처리했습니다. 계정이 활성화되고 ${r.gen}기 위키에 게시되었습니다.` : msg); onChanged() } catch (x) { toast(x.message, 'danger'); onChanged() }
  }
  return (
    <>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>신청서에는 LMS 계정과 위키 프로필이 함께 들어 있습니다. <b>즉시 가입</b> 공고는 신청과 동시에 가입·위키 게시가 끝나 있고, 문제가 있으면 <b>취소</b>(로그인 차단 + 위키 문서 내림)할 수 있습니다. <b>심사 후 가입</b> 공고는 합격 처리 시 계정 활성화와 위키 게시가 이뤄집니다.</p>
      <div className="toolbar"><div style={{ width: 220 }}><Select value={roundId} onChange={(e) => setRoundId(e.target.value)} aria-label="공고"><option value="">전체 공고</option>{rounds.map((r) => <option key={r.id} value={r.id}>{r.gen}기 · {r.title}</option>)}</Select></div></div>
      {list.length ? (
        <Table head={['기수', '이름', '학번', '학과', '아이디', '신청일', '상태', '']}>{list.map((a) => { const [lb, tone] = APP_STATUS[a.status] || [a.status]; return (
          <tr key={a.id}><td>{a.gen}기</td><td>{a.name}</td><td className="mono">{a.studentNo}</td><td>{a.dept}</td><td className="mono">{a.username || '-'}</td><td className="muted">{fmtDate(a.createdAt)}</td><td><Tag tone={tone}>{lb}</Tag></td>
            <td className="row" style={{ gap: 'var(--s-2)' }}>
              <Button size="sm" variant="ghost" onClick={() => setDetail(a)}>상세</Button>
              {a.status === 'received' && <><Button size="sm" variant="primary" onClick={() => act(a, 'pass')}>합격</Button><Button size="sm" variant="outline" onClick={() => act(a, 'fail', '불합격 처리했습니다')}>불합격</Button></>}
              {(a.status === 'joined' || a.status === 'pass') && <Button size="sm" variant="danger" onClick={() => act(a, 'cancel', '가입을 취소했습니다. 로그인이 차단되고 위키 문서가 내려갔습니다.', `${a.name} 님의 가입을 취소할까요? 로그인이 차단되고 위키 문서가 내려갑니다.`)}>가입 취소</Button>}
            </td></tr>) })}</Table>
      ) : <EmptyState title="접수된 신청이 없습니다">/recruit 에서 신청하면 여기에 표시됩니다.</EmptyState>}
      {detail && <ApplicationDetail a={detail} onClose={() => setDetail(null)} />}
    </>
  )
}

function RoundForm({ round, onClose, onSaved }) {
  const toast = useToast()
  const g0 = recruitGen(new Date())
  const [f, setF] = useState(() => round ? { ...round } : { gen: String(g0.num), title: `${g0.label} 신입부원 모집`, desc: '', start: new Date().toISOString().slice(0, 10), end: '', closed: false, instant: true })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.recruitRoundSave({ ...f, id: round?.id }); toast('모집 공고를 저장했습니다'); onSaved() } catch (x) { toast(x.message, 'danger') } finally { setBusy(false) }
  }
  return (
    <Modal wide title={round ? '모집 공고 수정' : '새 모집 공고'} onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" disabled={busy} onClick={save}>저장</Button></>}>
      <form className="stack" onSubmit={save}>
        <div className="grid grid--2">
          <Field label="기수" hint="0.5 단위 · 예: 5, 4.5(방학 모집). 위키 기수와 같은 번호예요"><Input type="number" step="0.5" min="1" max="99" required value={f.gen} onChange={set('gen')} disabled={!!round && round.count > 0} /></Field>
          <Field label="공고 제목"><Input required maxLength={60} value={f.title} onChange={set('title')} /></Field>
        </div>
        <div className="grid grid--2">
          <Field label="모집 시작일"><Input type="date" required value={f.start} onChange={set('start')} /></Field>
          <Field label="모집 종료일"><Input type="date" required value={f.end} onChange={set('end')} /></Field>
        </div>
        <Field label="입부 문구 (Markdown)" hint="입부 신청 페이지 상단에 그대로 보입니다"><Textarea style={{ minHeight: 180 }} maxLength={5000} value={f.desc} onChange={set('desc')} placeholder="동아리 소개, 모집 대상, 활동 내용, 일정 등을 적어 주세요" /></Field>
        <label className="check"><input type="checkbox" checked={f.instant !== false} onChange={set('instant')} /><span><b>신청 즉시 가입</b> — 심사 없이 신청하는 순간 LMS 계정이 활성화되고 해당 기수 위키에 프로필이 게시됩니다. 끄면 운영진이 합격 처리한 뒤에 가입됩니다.</span></label>
        {round && <label className="check"><input type="checkbox" checked={!!f.closed} onChange={set('closed')} /><span>모집 마감 (기간과 관계없이 신청 받지 않음)</span></label>}
      </form>
    </Modal>
  )
}

// 모집 공고 관리 (회장·부회장·창립자): 기수 설정 + 입부 문구 작성
function RoundsPanel({ rounds, onChanged }) {
  const toast = useToast()
  const [edit, setEdit] = useState(null) // null | 'new' | round
  const quick = async (fn, ok) => { try { await fn(); toast(ok); onChanged() } catch (x) { toast(x.message, 'danger') } }
  return (
    <>
      <div className="row row--between" style={{ marginBottom: 'var(--s-4)' }}>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', margin: 0 }}>기수별로 신입부원 모집 공고를 만들고 입부 문구를 작성합니다. 공고를 저장하면 위키에 해당 기수가 없을 때 자동으로 만들어집니다.</p>
        <Button variant="primary" onClick={() => setEdit('new')}><Icon name="plus" size={16} />새 모집 공고</Button>
      </div>
      {rounds.length ? <div className="stack">{rounds.map((r) => { const [lb, tone] = ROUND_STATUS[r.status]; return (
        <Card key={r.id}>
          <div className="row row--between row--wrap">
            <div className="row row--wrap" style={{ gap: 'var(--s-2)' }}><Tag tone="accent">{r.gen}기</Tag><b>{r.title}</b><Tag tone={tone}>{lb}</Tag><Tag>{r.instant !== false ? '즉시 가입' : '심사 후 가입'}</Tag></div>
            <div className="row" style={{ gap: 'var(--s-2)' }}>
              <Button size="sm" variant="outline" onClick={() => setEdit(r)}>수정</Button>
              <Button size="sm" variant="outline" onClick={() => quick(() => api.recruitRoundSave({ ...r, closed: !r.closed }), r.closed ? '마감을 해제했습니다' : '모집을 마감했습니다')}>{r.closed ? '마감 해제' : '마감'}</Button>
              <Button size="sm" variant="danger" onClick={() => confirm('이 공고를 삭제할까요?') && quick(() => api.recruitRoundDelete(r.id), '삭제했습니다')}>삭제</Button>
            </div>
          </div>
          <div className="faint" style={{ fontSize: 'var(--fs-xs)', marginTop: 6 }}>{r.start} ~ {r.end} · 신청 {r.count}건{r.pending ? ` (심사 대기 ${r.pending})` : ''}</div>
        </Card>) })}</div> : <EmptyState title="모집 공고가 없습니다">새 모집 공고를 만들어 보세요.</EmptyState>}
      {edit && <RoundForm round={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); onChanged() }} />}
    </>
  )
}

export function Admin() {
  const toast = useToast()
  const { user: self } = useAuth()
  const [tab, setTab] = useState('recruit')
  const [grantFor, setGrantFor] = useState(null)
  const [transferTo, setTransferTo] = useState('')
  const users = useAsync(() => api.users(), [])
  const rounds = useAsync(() => api.recruitRoundList(), [])
  const pend = useAsync(() => api.pendingAlumni(), [])
  const apps = useAsync(() => api.applications(), [])
  const expelled = useAsync(() => api.expelledList(), [])
  const src = useAsync(() => api.sources(), [])
  const nPend = (apps.data || []).filter((a) => a.status === 'received').length
  const top = isTop(self), leader = isLeader(self)
  const tabs = [['recruit', `입부 신청${nPend ? ` (${nPend})` : ''}`], ['users', '사용자·등급'], ['alumni', '선배글 승인'], ['news', '뉴스 소스']]
  if (leader) tabs.splice(1, 0, ['rounds', '모집 공고'])
  if (top) tabs.push(['president', '회장 메뉴'])
  // 비밀번호 초기화(분실 대응): 임시 비밀번호는 이 화면에서 한 번만 보여 준다. 당사자에게 안전한 방법으로 전달하세요.
  const resetPw = async (u) => {
    if (!confirm(`${u.name} 님의 비밀번호를 초기화할까요? 임시 비밀번호가 발급되고 로그인 후 반드시 변경해야 합니다.`)) return
    try { const r = await api.resetPassword(u.id); prompt(`${r.name} 님의 임시 비밀번호입니다. 이 창을 닫으면 다시 볼 수 없습니다.`, r.temp) } catch (x) { toast(x.message, 'danger') }
  }
  // 추방: 자기보다 낮은 계급만(운영진→부원·졸업생, 회장·부회장→운영진까지). 사유 필수.
  const expel = async (u) => {
    const reason = prompt(`${u.name} 님을 동아리에서 추방합니다. 로그인이 막히고 스터디·프로젝트 참여가 해제됩니다.
추방 사유를 입력하세요(기록으로 남습니다):`)
    if (reason === null) return
    try { await api.expelUser(u.id, reason); toast(`${u.name} 님을 추방했습니다`); users.reload(); expelled.reload() } catch (x) { toast(x.message, 'danger') }
  }
  // 등급 변경: 로그인한 계정이 부여할 수 있는 등급만 선택지에 나온다(assignableGrades). 회장 지정은 회장 메뉴로 이어진다.
  const changeGrade = async (u, key) => {
    if (key === 'president') { setTransferTo(u.id); setTab('president'); return }
    try {
      await api.setGrade(u.id, key)
      toast(key === 'alumni' ? '졸업생으로 전환했습니다. 이용 가능한 기능을 지정하세요.' : `${u.name} 님을 ${GRADES[key].label}(으)로 변경했습니다`)
      users.reload(); if (key === 'alumni' && u.role !== 'alumni') setGrantFor({ ...u, role: 'alumni', grants: ['alumniWrite'] })
    } catch (x) { toast(x.message, 'danger'); users.reload() }
  }
  return (
    <>
      <PageHead eyebrow="Admin" title="운영진 관리" />
      <div className="container section--tight" style={{ paddingTop: 'var(--s-5)' }}>
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'users' && users.data && <>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-4)' }}>등급은 계급 순서(창립자·회장 > 부회장 > 운영진 > 부원·졸업생)로 부여합니다. 자기보다 낮은 계급의 계정만 바꿀 수 있고, 자기보다 낮은 등급만 부여할 수 있습니다. 부원 등급은 가입 학기로 자동 계산되며, 정회원·준회원·신입부원을 직접 지정하면 그 학기부터 이어서 계산됩니다. 졸업생으로 전환한 계정은 아래에서 지정한 기능만 사용할 수 있습니다.</p>
          <Table head={['이름', '아이디', '기수', '가입', '등급', '등급 변경', '졸업생 권한', '비밀번호', '추방']}>{users.data.map((u) => { const g = gradeOf(u); return <tr key={u.id}><td><span className="row" style={{ gap: 'var(--s-2)' }}><UserAvatar id={u.id} name={u.name} />{' '}<UserLink id={u.id} name={u.name} /></span></td><td className="mono">{u.username}</td><td>{u.gen}기</td><td className="muted">{semesterLabel(semesterIndex(u.joinedAt))}</td><td><Tag tone={g.tone || undefined}>{postLabel(u)}</Tag>{honorTags(u).map((h) => <Tag key={h}>{h}</Tag>)}</td><td style={{ width: 160 }}>{(() => {
            const opts = assignableGrades(self)
            const locked = u.id === self.id || rankOf(u) >= rankOf(self) || !opts.length
            const list = [...new Set([g.key, ...opts])]
            const why = u.post === 'founder' ? '창립자 등급은 변경할 수 없습니다' : u.post === 'president' ? '회장은 [회장 메뉴]에서 위임·지정합니다' : rankOf(u) >= rankOf(self) && u.id !== self.id ? '자신보다 같거나 높은 등급은 변경할 수 없습니다' : undefined
            return <Select value={g.key} disabled={locked} title={why} aria-label={`${u.name} 등급`} onChange={(e) => changeGrade(u, e.target.value)}>{list.map((k) => <option key={k} value={k} disabled={!opts.includes(k)}>{GRADES[k].label}{k === 'president' ? ' (위임·지정)' : ''}</option>)}</Select>
          })()}</td><td>{u.role === 'alumni' ? <Button size="sm" variant="outline" onClick={() => setGrantFor(u)}>권한 {u.grants?.length || 0}개</Button> : <span className="faint">-</span>}</td><td>{u.id !== self.id && rankOf(u) < rankOf(self) ? <Button size="sm" variant="outline" onClick={() => resetPw(u)}>초기화</Button> : <span className="faint">-</span>}</td><td>{u.id !== self.id && rankOf(u) < rankOf(self) ? <Button size="sm" variant="danger" onClick={() => expel(u)}>추방</Button> : <span className="faint">-</span>}</td></tr> })}</Table>
          {leader && (expelled.data || []).length > 0 && <div style={{ marginTop: 'var(--s-6)' }}><h3 style={{ marginBottom: 'var(--s-3)' }}>추방된 계정</h3><Table head={['이름', '아이디', '사유', '처리', '']}>{expelled.data.map((u) => <tr key={u.id}><td>{u.name}</td><td className="mono">{u.username}</td><td>{u.expelReason}</td><td>{u.expelledBy} · {fmtDate(u.expelledAt)}</td><td><Button size="sm" variant="outline" onClick={async () => { if (confirm(`${u.name} 님의 추방을 취소할까요? (부원으로 복구되며 직책은 복구되지 않습니다)`)) { try { await api.reinstateUser(u.id); toast('추방을 취소했습니다'); users.reload(); expelled.reload() } catch (x) { toast(x.message, 'danger') } } }}>추방 취소</Button></td></tr>)}</Table></div>}
        </>}
        {tab === 'president' && top && users.data && <PresidentPanel users={users.data} self={self} initialTo={transferTo} onChanged={() => users.reload()} />}
        {tab === 'president' && self.post === 'founder' && users.data && <FounderTransfer users={users.data} self={self} onDone={() => users.reload()} />}
        {grantFor && <GrantModal u={grantFor} onClose={() => setGrantFor(null)} onSaved={() => { setGrantFor(null); users.reload() }} />}
        {tab === 'alumni' && pend.data && (pend.data.length ? <Table head={['제목', '작성자', '작성일', '']}>{pend.data.map((a) => <tr key={a.id}><td><Link to={`${LMS_BASE}/alumni/${a.id}`}>{a.title}</Link></td><td>{a.author}</td><td>{fmtDate(a.createdAt)}</td><td className="row"><Button size="sm" variant="primary" onClick={async () => { await api.alumniApprove(a.id, 'approved'); toast('승인됨'); pend.reload() }}>승인</Button></td></tr>)}</Table> : <EmptyState icon="check" title="대기 중인 글이 없습니다" />)}
        {tab === 'recruit' && apps.data && <ApplicationsPanel apps={apps.data} rounds={rounds.data || []} onChanged={() => { apps.reload(); users.reload(); rounds.reload() }} />}
        {tab === 'rounds' && leader && rounds.data && <RoundsPanel rounds={rounds.data} onChanged={() => { rounds.reload(); apps.reload() }} />}
        {tab === 'news' && src.data && <div className="stack" style={{ maxWidth: 520 }}>{src.data.map((s) => <Card key={s.key} className="row row--between"><span>{s.name}</span><Button size="sm" variant={s.on ? 'primary' : 'outline'} onClick={async () => { await api.toggleSource(s.key); src.reload(); toast('저장됨 — 새로고침하면 뉴스바에 반영됩니다') }}>{s.on ? 'ON' : 'OFF'}</Button></Card>)}</div>}
      </div>
    </>
  )
}

export function ErrorPage({ code = 404 }) {
  const m = { 404: ['페이지를 찾을 수 없습니다', '주소가 바뀌었거나 삭제된 페이지입니다.'], 403: ['접근 권한이 없습니다', '이 영역은 현역 부원(또는 운영진)만 볼 수 있습니다.'] }[code]
  return <div className="container error-page"><div className="big">{code}</div><h1 style={{ fontSize: 'var(--fs-2xl)', marginBottom: 'var(--s-3)' }}>{m[0]}</h1><p>{m[1]}</p><Button variant="primary" to="/">홈으로</Button></div>
}
