import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button, Card, Icon, Tag, fmtDate, useAsync, Skeleton } from '../components/ui/index.jsx'
import { LMS_BASE, canAccess } from '../config/nav.js'
import { useAuth } from '../auth/AuthContext.jsx'

const SCRIPT = [
  { t: '$ whoami', c: 'p' },
  { t: 'mjsec — 명지대학교 정보보안 동아리', c: '' },
  { t: '$ ls ./activities', c: 'p' },
  { t: 'ctf/   study/   seminar/   wargame/', c: 'dim' },
  { t: '$ ./solve.py --target flag', c: 'p' },
  { t: '[+] exploit sent …', c: 'ok' },
  { t: 'MJSEC{l3arn_h4ck_d3f3nd}', c: 'flag' },
]

function Terminal() {
  const [n, setN] = useState(0) // 완성된 줄 수
  const [chars, setChars] = useState(0)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setN(SCRIPT.length); return }
    if (n >= SCRIPT.length) return
    const line = SCRIPT[n].t
    if (chars < line.length) {
      const id = setTimeout(() => setChars(chars + 1), SCRIPT[n].c === 'p' ? 55 : 14)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => { setN(n + 1); setChars(0) }, 420)
    return () => clearTimeout(id)
  }, [n, chars])
  return (
    <div className="term" aria-hidden="true">
      <div className="term__bar"><i /><i /><i /><span>mjsec@club:~</span></div>
      <div className="term__body">
        {SCRIPT.slice(0, n).map((l, i) => <div key={i} className={l.c}>{l.t}</div>)}
        {n < SCRIPT.length && <div className={SCRIPT[n].c}>{SCRIPT[n].t.slice(0, chars)}<span className="caret" /></div>}
        {n >= SCRIPT.length && <div className="p">$ <span className="caret" /></div>}
      </div>
    </div>
  )
}

const FEATURES = [
  { icon: 'flag', title: 'CTF & 워게임', desc: '교내외 대회에 팀으로 출전하고, 풀이를 공유하며 함께 성장합니다.' },
  { icon: 'book', title: '분야별 스터디', desc: '웹·포너블·리버싱·암호·포렌식. 기수별 커리큘럼과 과제로 체계적으로 학습합니다.' },
  { icon: 'mic', title: '정기 세미나', desc: '부원이 직접 발표하고 자료를 남깁니다. 가르치는 것이 가장 빠른 학습입니다.' },
  { icon: 'users', title: '선후배 네트워크', desc: '졸업한 선배들의 진로 이야기와 노하우를 후배에게 전달합니다.' },
]

function Locked({ title, next, children }) {
  return (
    <Card className="locked">
      <div className="empty__icon"><Icon name="lock" size={22} /></div>
      <div><h3>{title}</h3><p className="muted">{children}</p></div>
      <Button variant="outline" size="sm" to={`/login?next=${encodeURIComponent(next)}`}>부원 로그인</Button>
    </Card>
  )
}

export default function Landing() {
  const { role, user } = useAuth()
  // LMS 콘텐츠(공지·선배의 한마디)는 부원(과 운영진이 열람 권한을 준 졸업생)에게만 노출
  const canNotice = canAccess('member', role, user?.grants, 'notice')
  const canAlumni = canAccess('member', role, user?.grants, 'alumni')
  const notices = useAsync(() => (canNotice ? api.boardList('notice', { size: 3 }) : Promise.resolve(null)), [canNotice])
  const alumni = useAsync(() => (canAlumni ? api.boardList('alumni', { size: 2 }) : Promise.resolve(null)), [canAlumni])
  return (
    <>
      <section className="hero">
        <div className="container hero__in">
          <div>
            <div className="hero__badge"><b>RECRUIT</b>2026 2학기 신입 부원 모집 중</div>
            <h1>해킹을 배우고,<br /><span className="grad">지키는 사람들.</span></h1>
            <p className="hero__lead">MJSEC은 명지대학교 정보보안 동아리입니다. 경험이 없어도 괜찮습니다. 호기심과 끈기만 있으면 함께 성장할 수 있어요.</p>
            <div className="hero__cta">
              {!user && <Button variant="primary" size="lg" to="/recruit">입부 신청하기 <Icon name="arrow" size={18} /></Button>}
              <Button variant="outline" size="lg" to="/about">동아리 소개</Button>
            </div>
          </div>
          <Terminal />
        </div>
        <div className="container">
          <div className="stats" role="list">
            {[['2019', '설립'], ['60+', '누적 부원'], ['12', 'CTF 입상'], ['6', '진행 스터디']].map(([b, s]) => <div key={s} className="stat" role="listitem"><b>{b}</b><span>{s}</span></div>)}
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="sec-head"><div><div className="eyebrow">What we do</div><h2>MJSEC에서 하는 일</h2><p>실습 중심으로 배우고, 결과를 기록으로 남깁니다.</p></div></div>
        <div className="grid grid--4">
          {FEATURES.map((f) => <Card key={f.title} className="feature"><div className="feature__ic"><Icon name={f.icon} size={22} /></div><h3>{f.title}</h3><p>{f.desc}</p></Card>)}
        </div>
      </section>

      <section className="section container" style={{ paddingTop: 0 }}>
        <div className="sec-head">
          <div><div className="eyebrow">Notice</div><h2>최근 공지</h2></div>
          {canNotice && <Button variant="ghost" size="sm" to={`${LMS_BASE}/notice`}>전체 보기 <Icon name="arrow" size={14} /></Button>}
        </div>
        {!canNotice ? <Locked title="공지사항은 부원 전용입니다" next={`${LMS_BASE}/notice`}>MJSEC 부원으로 로그인하면 동아리 소식과 일정을 볼 수 있어요.</Locked> : (
          <Card className="card--flat" style={{ padding: 'var(--s-2) var(--s-4)' }}>
            {!notices.data ? <div className="stack" style={{ padding: 'var(--s-4)' }}><Skeleton h={22} /><Skeleton h={22} /><Skeleton h={22} /></div> : (
              <ul className="news-list">
                {notices.data.items.map((p) => (
                  <li key={p.id}><Link to={`${LMS_BASE}/notice/${p.id}`}>
                    {p.important && <Tag tone="danger">중요</Tag>}<span className="t">{p.title}</span><time>{fmtDate(p.createdAt)}</time>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </section>

      <section className="section container" style={{ paddingTop: 0 }}>
        <div className="sec-head">
          <div><div className="eyebrow">Alumni</div><h2>선배의 한마디</h2><p>졸업생이 후배에게 전하는 진짜 이야기.</p></div>
          {canAlumni && <Button variant="ghost" size="sm" to={`${LMS_BASE}/alumni`}>더 보기 <Icon name="arrow" size={14} /></Button>}
        </div>
        {!canAlumni ? <Locked title="선배의 한마디는 부원 전용입니다" next={`${LMS_BASE}/alumni`}>부원으로 로그인하면 졸업생 선배들의 진로 이야기를 읽을 수 있어요.</Locked> : (
          <div className="grid grid--2">
            {(alumni.data?.items || []).map((a) => (
              <Card key={a.id} className="quote" to={`${LMS_BASE}/alumni/${a.id}`}>
                <p>{a.body.replace(/[*#>_`]/g, '').slice(0, 110)}…</p>
                <footer>{a.gen}기 · {a.showOrg ? a.org : '비공개'}</footer>
              </Card>
            ))}
          </div>
        )}
      </section>

      {!user && (
      <section className="container" style={{ paddingTop: 'var(--s-5)' }}>
        <div className="cta-band">
          <h2>다음 기수는 당신입니다</h2>
          <p>모집 기간 12/1 – 12/14 · 학년·전공 무관</p>
          <Button variant="primary" size="lg" to="/recruit">지금 지원하기</Button>
        </div>
      </section>
      )}
    </>
  )
}
