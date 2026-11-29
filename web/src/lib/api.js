// 로컬 개발용 API 계층. 현재는 localStorage 기반 mock 이며, 함수 시그니처는
// 이후 Spring 백엔드(/api/v1) 호출로 1:1 교체할 수 있게 유지한다.
// ※ mock 의 권한 검사는 UX 용이다. 실제 보안은 백엔드 검증이 담당해야 한다(프롬프트 §3).

import { canAccess } from '../config/nav.js'
import { PROGRESS_STATUS, can, currentWeek } from '../config/project.js'
import { canStudy } from '../config/study.js'
import { ALUMNI_DEFAULT_GRANTS, GRADE_RANK, cleanGrants, gradeKey, genId, genNum, genTerm, isGenNum, isLeader, isTop, rankOf, recruitGen, wikiOwnOnly } from '../config/grade.js'
import { WG_CATEGORIES, WG_DIFFICULTY, WG_MAX_FILES, WG_MAX_LINKS, WG_POINTS, WG_RATE } from '../config/wargame.js'
import { ALLOWED as UPLOAD_ALLOWED, MAX as UPLOAD_MAX, POST_IMG_CHARS, POST_IMG_MAX, safeHttpUrl } from './upload.js'

const LS = 'mjsec.mock.v1'
const delay = (ms = 140) => new Promise((r) => setTimeout(r, ms))
const uid = () => Math.random().toString(36).slice(2, 10)
const now = () => new Date().toISOString()
const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString()
const daysLater = (d) => new Date(Date.now() + d * 864e5).toISOString()

const seed = () => ({
  users: [
    { id: 'u1', username: 'admin', password: 'admin1234', name: '운영진', role: 'admin', gen: 7, studentNo: '60190001' },
    { id: 'u2', username: 'member', password: 'member1234', name: '김명지', role: 'member', gen: 9, studentNo: '60221234' },
    { id: 'u3', username: 'alumni', password: 'alumni1234', name: '박선배', role: 'alumni', gen: 3, studentNo: '60160777' },
  ],
  news: [
    { id: 'n1', title: 'Chrome 제로데이 취약점 긴급 패치 배포', summary: 'V8 엔진 타입 혼동 취약점이 실제 공격에 악용 중. 최신 버전으로 즉시 업데이트를 권고.', source: 'KISA 보호나라', url: 'https://www.boho.or.kr/', on: true },
    { id: 'n2', title: 'CISA KEV 카탈로그에 신규 취약점 3건 추가', summary: '네트워크 장비 인증 우회 취약점 포함. 연방기관은 기한 내 조치 필요.', source: 'CISA', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog', on: true },
    { id: 'n3', title: '국내 대형 커머스 개인정보 유출 정황 조사 착수', summary: '크리덴셜 스터핑으로 추정되는 계정 탈취. 비밀번호 재사용 점검 및 2차 인증 권고.', source: '보안뉴스', url: 'https://www.boannews.com/', on: true },
    { id: 'n4', title: '랜섬웨어 그룹, 리눅스 ESXi 대상 변종 확산', summary: '가상화 인프라를 겨냥한 암호화 변종. 백업 격리와 관리 인터페이스 분리 필요.', source: 'The Hacker News', url: 'https://thehackernews.com/', on: true },
    { id: 'n5', title: 'AI 코딩 도구 통한 공급망 공격 사례 증가', summary: '악성 패키지명을 환각으로 추천받는 슬롭스쿼팅 위험. 의존성 검증 필수.', source: 'The Hacker News', url: 'https://thehackernews.com/', on: true },
  ],
  sources: [
    { key: 'kisa', name: 'KISA 보호나라', on: true },
    { key: 'cisa', name: 'CISA Advisories', on: true },
    { key: 'boan', name: '보안뉴스 RSS', on: true },
    { key: 'thn', name: 'The Hacker News', on: false },
  ],
  notice: [
    { id: 'p1', title: '2026 2학기 신입 부원 모집 안내', body: '## 모집 개요\n\n- **기간** 12/1 ~ 12/14\n- **대상** 정보보안에 관심 있는 명지대 재학생 누구나\n\n해킹 경험은 필요 없습니다. 호기심만 가져오세요.\n\n지원은 [입부 신청](/recruit) 페이지에서 가능합니다.', author: '운영진', createdAt: daysAgo(1), pinned: true, important: true, views: 342 },
    { id: 'p2', title: '12월 정기 세미나: 웹 해킹 입문 — SQLi 실습', body: '### 일정\n\n매주 목요일 18:00, 공학관 B101.\n\n실습 환경은 사전 공유드립니다. 노트북을 지참해 주세요.', author: '운영진', createdAt: daysAgo(3), pinned: false, important: false, views: 198 },
    { id: 'p3', title: '교내 CTF 대회 후기 및 시상', body: '우리 동아리 팀이 **2위**를 기록했습니다. 참가한 모든 부원분들 수고하셨습니다!\n\n풀이 공유는 자료실에 업로드됩니다.', author: '운영진', createdAt: daysAgo(9), pinned: false, important: false, views: 421 },
    { id: 'p4', title: '동아리방 이용 규칙 개정', body: '1. 퇴실 시 장비 전원 확인\n2. 외부인 동반 시 사전 공지\n3. 개인 서버 구동은 운영진 승인 후', author: '운영진', createdAt: daysAgo(15), pinned: false, important: false, views: 120 },
  ],
  alumni: [
    { id: 'a1', title: '모의해킹 업무를 하며 느낀 점', body: '학부 때 CTF에서 막혔던 경험이 지금 가장 큰 자산입니다. **막히는 시간을 두려워하지 마세요.** 문서를 끝까지 읽는 습관이 실력의 절반입니다.', author: '박선배', createdAt: daysAgo(20), gen: 3, org: '보안 컨설팅 · 모의해킹', showOrg: true, showName: true, status: 'approved', views: 88 },
    { id: 'a2', title: '취업 준비 — 포트폴리오는 이렇게', body: '풀이 블로그와 직접 만든 도구가 이력서보다 강합니다. 하나를 끝까지 만들어 공개하세요.', author: '이졸업', createdAt: daysAgo(40), gen: 2, org: '클라우드 보안', showOrg: true, showName: false, status: 'approved', views: 140 },
    { id: 'a3', title: '대학원 진학을 고민하는 후배에게', body: '연구는 질문의 질이 전부입니다. 논문 읽기를 동아리 스터디로 시작해 보세요.', author: '최박사', createdAt: daysAgo(60), gen: 1, org: '대학원 · 시스템 보안', showOrg: true, showName: true, status: 'approved', views: 76 },
  ],
  library: [
    { id: 'l1', cat: 'seminar', title: 'Web Hacking 101 — 인젝션 계열 총정리', desc: 'SQLi·NoSQLi·SSTI 원리부터 방어까지 정리한 세미나 슬라이드.', author: '김명지', gen: 9, tags: ['웹'], kind: 'pdf', fileName: 'web-hacking-101.pdf', size: 3_200_000, views: 210, createdAt: daysAgo(5), public: true },
    { id: 'l2', cat: 'seminar', title: 'Pwnable 입문: 스택 오버플로우', desc: 'gdb/pwndbg 사용법과 ret2libc 실습.', author: '운영진', gen: 7, tags: ['포너블'], kind: 'pptx', fileName: 'pwn-bof.pptx', size: 5_400_000, views: 167, createdAt: daysAgo(12), public: false },
    { id: 'l3', cat: 'study', title: '리버싱 기초: x86 어셈블리 치트시트', desc: '레지스터·호출 규약·자주 쓰는 명령어 한 장 요약.', author: '박선배', gen: 3, tags: ['리버싱'], kind: 'pdf', fileName: 'x86-cheatsheet.pdf', size: 820_000, views: 305, createdAt: daysAgo(22), public: true },
    { id: 'l4', cat: 'study', title: 'RSA 공격 모음 (Wiener, Hastad, 공통 모듈러스)', desc: '직접 푼 문제 코드와 함께 정리.', author: '이졸업', gen: 2, tags: ['암호'], kind: 'zip', fileName: 'rsa-attacks.zip', size: 1_100_000, views: 98, createdAt: daysAgo(30), public: false },
    { id: 'l5', cat: 'study', title: '디스크 포렌식 실습 가이드', desc: 'FTK Imager, Autopsy 기본 플로우.', author: '운영진', gen: 7, tags: ['포렌식'], kind: 'md', fileName: 'forensics-guide.md', size: 42_000, views: 54, createdAt: daysAgo(44), public: false },
  ],
  studies: [
    { id: 's1', title: '웹 해킹 입문반', field: '웹', gen: 9, period: '2026.09 – 2026.12', mentor: '운영진', status: 'open', members: ['김명지', '정하늘', '오서준', '한지우'], desc: '매주 이론과 실습을 병행하며 OWASP Top 10을 직접 공격·방어해 본다.', weeks: ['HTTP & 개발자 도구', 'SQL Injection', 'XSS / CSRF', '인증·세션 취약점', '파일 업로드 & SSRF', 'CTF 모의 풀이'] },
    { id: 's2', title: '리버스 엔지니어링 심화', field: '리버싱', gen: 8, period: '2026.09 – 2026.12', mentor: '박선배', status: 'open', members: ['김명지', '강도윤'], desc: 'IDA/Ghidra로 실제 악성코드 샘플을 분석한다.', weeks: ['어셈블리 복습', '정적 분석', '동적 분석 / x64dbg', '패킹과 언패킹', '악성코드 행위 분석'] },
    { id: 's3', title: '암호학 스터디', field: '암호', gen: 8, period: '2026.03 – 2026.06', mentor: '이졸업', status: 'closed', members: ['윤서연', '임재민'], desc: '고전 암호부터 격자 기반 공격까지.', weeks: ['고전 암호', 'RSA', 'ECC', '격자 기초'] },
  ],
  assignments: [
    { id: 'as1', studyId: 's1', title: 'DVWA SQL Injection 풀이 리포트', desc: 'Low~High 난이도 우회 과정을 스크린샷과 함께 정리하세요.', due: daysLater(5), week: 2 },
    { id: 'as2', studyId: 's1', title: 'XSS 3종 Payload 정리', desc: 'Reflected/Stored/DOM 각각 시나리오 1개씩.', due: daysAgo(2), week: 3 },
    { id: 'as3', studyId: 's2', title: '크랙미 3종 분석', desc: '분석 과정과 키 생성 로직을 설명하세요.', due: daysLater(9), week: 3 },
  ],
  submissions: [
    { id: 'sb1', assignmentId: 'as2', userId: 'u2', userName: '김명지', text: 'Reflected: ?q=<script>…\nStored: 댓글 폼…', link: 'https://github.com/example/xss', fileName: '', createdAt: daysAgo(3), status: 'reviewed', score: 92, feedback: '시나리오가 구체적이라 좋습니다. DOM XSS 싱크 설명만 보강해 주세요.' },
  ],
  hof: [
    { id: 'h1', year: 2026, event: '교내 CTF', rank: '2위', team: 'MJSEC-A', members: ['김명지', '정하늘', '오서준'], desc: '웹·포너블 분야에서 고르게 득점.' },
    { id: 'h2', year: 2026, event: '전국 대학생 정보보호 경진대회', rank: '장려상', team: 'null_ptr', members: ['강도윤', '한지우'], desc: '리버싱 문제 전부 해결.' },
    { id: 'h3', year: 2025, event: 'KISA 청소년·대학생 CTF', rank: '3위', team: 'Mj0day', members: ['박선배', '이졸업', '최박사'], desc: '암호 문제 First Blood.' },
    { id: 'h4', year: 2025, event: 'DEFCON CTF 예선', rank: '참가', team: 'MJSEC', members: ['운영진'], desc: '첫 국제 대회 출전.' },
  ],
  recruit: { open: true, start: '2026-12-01', end: '2026-12-14', applications: [] },
})

// 주차 항목 정규화: 문자열(구 데이터) → 객체. id 는 결정적으로 만들어 댓글 target 이 유지된다.
const normWeek = (w, i) => (typeof w === 'string'
  ? { id: `w${i + 1}`, title: w, desc: '', links: [], files: [] }
  : { id: w.id || `w${i + 1}`, title: w.title || '', desc: w.desc || '', links: w.links || [], files: w.files || [] })

// 위키 이전 데이터(정적 JSON)는 필요할 때 지연 로딩한다.
let wikiCache
const wikiBase = () => (wikiCache ||= import('../data/wiki.json').then((m) => m.default))

// 데모 계정(알려진 비밀번호)은 개발·데모 빌드에서만 만든다. 운영 빌드(vite PROD, VITE_DEMO≠1)는 사용자 없이 시작하고 첫 접속 때 창립자 계정을 직접 만든다(needsSetup/setupFounder).
const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {}
const DEMO = !ENV.PROD || ENV.VITE_DEMO === '1'
const SCHEMA = 3
let db
function load() {
  if (db) return db
  try {
    const raw = localStorage.getItem(LS)
    db = raw ? JSON.parse(raw) : seed()
    if (!raw && !DEMO) db.users = []
  } catch {
    db = seed()
    if (!DEMO) db.users = []
  }
  if (!db.comments) db.comments = seedComments()
  if (DEMO) for (const u of EXTRA_USERS) if (!db.users.some((x) => x.id === u.id)) db.users.push(u)
  if (DEMO) { const f = EXTRA_USERS.find((x) => x.id === 'u8'); const o = db.users.find((x) => x.id === 'u8'); if (o && o.post === 'founder' && o.username === 'founder') { delete o.password; Object.assign(o, { username: f.username, pwHash: f.pwHash, name: f.name, studentNo: f.studentNo, wikiPath: f.wikiPath }) } } // 예전 데모 창립자 → 이종윤
  db.schemaVersion = SCHEMA
  // 가입 학기(등급 산정용) 마이그레이션: 데모 계정은 학기별 등급이 골고루 보이도록 고정, 그 외는 오늘로
  db.users.forEach((u) => { if (!u.joinedAt) u.joinedAt = SEED_JOINED[u.id] || now() })
  db.users.forEach((u) => { if (u.role === 'alumni' && !Array.isArray(u.grants)) u.grants = [...ALUMNI_DEFAULT_GRANTS] })
  db.users.forEach((u) => { if (u.post === 'president' && !u.terms) u.terms = [{ post: 'president', term: u.presidentTerm || 1 }] })
  if (!db.free) db.free = seedFree()
  if (!db.about) db.about = structuredClone(ABOUT_DEFAULT)
  if (!db.gallery) db.gallery = []
  db.notice.forEach((n) => { if (!n.category) n.category = 'club' })
  if (!db.notice.some((n) => n.category === 'job' || n.category === 'bootcamp')) db.notice.push(...seedNoticeExtra())
  if (!db.notice.some((n) => n.category === 'ctf')) db.notice.push(...seedNoticeExtra().filter((n) => n.category === 'ctf'))
  db.studies.forEach((s) => { if (!s.photos) s.photos = []; if (s.cover === undefined) s.cover = ''; if (s.recruiting === undefined) s.recruiting = s.status === 'open'; if (s.recruitNote === undefined) s.recruitNote = '' })
  if (!db.recruit.rounds) { // 구 데이터(단일 모집 기간) → 기수별 모집 공고
    const g0 = recruitGen(new Date()); const keep = db.recruit.applications || []
    db.recruit = { rounds: [{ id: 'r1', gen: g0.num, title: `${g0.label} 신입부원 모집`, desc: DEFAULT_RECRUIT_DESC, start: dateStr(-3), end: dateStr(14), closed: false, instant: true, createdAt: now() }], applications: keep }
  }
  if (!db.projects) Object.assign(db, seedProjects())
  // 기존 저장 데이터 보강(마이그레이션): 프로젝트 저장소, 보고서 요약/체크리스트, 워게임
  db.projects.forEach((p) => { if (p.repoUrl === undefined) p.repoUrl = SEED_REPOS[p.id] || '' })
  db.progress.forEach((x) => {
    if (!Array.isArray(x.checklist)) {
      const e = SEED_REPORTS[x.id]
      x.summary = x.summary ?? e?.summary ?? ''
      x.checklist = e ? e.checklist.map(([text, done], i) => ({ id: `${x.id}-c${i}`, text, done: !!done })) : []
    }
  })
  if (!db.wargame) db.wargame = seedWargame()
  // 명예의 전당 상세 / 스터디 멤버(멘토·멘티) 마이그레이션
  db.hof.forEach((h) => { const e = HOF_DETAIL[h.id]; if (h.detail === undefined) Object.assign(h, { date: e?.date || '', organizer: e?.organizer || '', place: e?.place || '', detail: e?.detail || '' }) })
  if (!db.studyJoins) db.studyJoins = []
  db.studies.forEach((st) => normStudy(st, db.users))
  if (!db.wikiEdits) db.wikiEdits = { pages: {}, deleted: [] } // 위키 원본은 정적 데이터, 편집분만 여기에 저장
  db.studies.forEach((st) => { st.weeks = (st.weeks || []).map(normWeek) })
  return db
}

const weeksAgo = (w) => daysAgo(w * 7)
// 데모 계정 가입일: 정회원(김명지) / 준회원(정하늘) / 신입부원(오서준) 이 모두 보이도록
const SEED_JOINED = { u1: '2023-03-02T00:00:00.000Z', u2: '2025-03-04T00:00:00.000Z', u3: '2020-03-02T00:00:00.000Z', u4: '2026-03-05T00:00:00.000Z', u5: '2026-09-03T00:00:00.000Z', u6: '2022-03-02T00:00:00.000Z', u7: '2024-03-04T00:00:00.000Z', u8: '2016-03-02T00:00:00.000Z' }
const EXTRA_USERS = [
  { id: 'u4', username: 'member2', password: 'member1234', name: '정하늘', role: 'member', gen: 9, studentNo: '60221111' },
  { id: 'u6', username: 'president', password: 'president1234', name: '한회장', role: 'admin', post: 'president', presidentTerm: 10, terms: [{ post: 'president', term: 10 }], gen: 8, studentNo: '60200001' },
  // 창립자: 위키 1기 이종윤 문서와 연결. 비밀번호는 평문이 아니라 PBKDF2 해시로만 둔다.
  { id: 'u8', username: '60201970', pwHash: 'pbkdf2$100000$0f5c6f17af380f905960013523afb3ec$941c0fe7c23190a3c961404c12702c6e815ccab0e57aaa86df02b51477f008ac', name: '이종윤', role: 'admin', post: 'founder', gen: 1, studentNo: '60201970', wikiPath: 'members/1st/이종윤' },
  { id: 'u7', username: 'vice', password: 'vice1234', name: '윤부회장', role: 'admin', post: 'vice', gen: 9, studentNo: '60210002' },
  { id: 'u5', username: 'member3', password: 'member1234', name: '오서준', role: 'member', gen: 9, studentNo: '60222222' },
]
const post = (id, projectId, week, title, body, percent, status, authorId, author, authorRole, ago) => ({ id, projectId, week, title, body, percent, status, authorId, author, authorRole, createdAt: daysAgo(ago) })
const seedProjects = () => ({
  projects: [
    { id: 'pj1', title: 'MJSEC 통합 플랫폼', summary: '홍보·LMS·위키를 하나로 합치는 동아리 공식 웹 플랫폼', desc: '## 목표\n\n세 개로 나뉜 사이트를 **하나의 랜딩 앱**으로 통합합니다.\n\n## 범위\n\n- 공용 디자인 토큰 / 레이아웃\n- LMS(공지·자료실·스터디) 이관\n- 위키 멤버 디렉터리 이전\n\n## 진행 방식\n\n매주 목요일 스프린트 회의, 진행사항은 이 페이지의 **진행 현황** 탭에 기록합니다.', tags: ['웹', 'React', 'Spring'], status: 'active', recruiting: true, lookingFor: ['UI/UX 디자인', '프론트엔드'], maxMembers: 6, weeks: 12, startDate: weeksAgo(6), createdAt: weeksAgo(6),
      members: [{ userId: 'u2', name: '김명지', role: 'PM' }, { userId: 'u4', name: '정하늘', role: 'PL' }, { userId: 'u5', name: '오서준', role: 'MEMBER' }, { userId: null, name: '한지우', role: 'MEMBER' }] },
    { id: 'pj2', title: 'CTF 워게임 서버', summary: '부원이 출제한 문제를 상시 운영하는 워게임 플랫폼', desc: '## 목표\n\n동아리 내부 CTF 문제를 **컨테이너 단위로 격리**해 상시 운영합니다.\n\n- 문제별 Docker 격리\n- 점수판 / 팀 기능\n- 출제자용 관리 화면', tags: ['웹', 'DevOps', 'CTF'], status: 'active', recruiting: false, lookingFor: [], maxMembers: 5, weeks: 8, startDate: weeksAgo(3), createdAt: weeksAgo(3),
      members: [{ userId: 'u5', name: '오서준', role: 'PM' }, { userId: null, name: '강도윤', role: 'PL' }, { userId: 'u2', name: '김명지', role: 'MEMBER' }] },
    { id: 'pj3', title: '취약점 분석 자동화 도구', summary: '바이너리 취약점 후보를 자동으로 추려 주는 분석 보조 도구', desc: '## 아이디어\n\n정적 분석 결과에서 **위험 패턴**을 점수화해 우선순위를 알려 줍니다.\n\n함께할 Python 개발자와 리버서를 찾고 있어요!', tags: ['리버싱', 'Python'], status: 'planning', recruiting: true, lookingFor: ['Python 개발', '리버싱'], maxMembers: 4, weeks: 10, startDate: daysLater(7), createdAt: daysAgo(2),
      members: [{ userId: 'u4', name: '정하늘', role: 'PM' }] },
  ],
  projectApps: [
    { id: 'pa1', projectId: 'pj3', userId: 'u2', name: '김명지', position: 'Python 개발', message: '자동화 도구를 만들어 본 경험이 있어 지원합니다.', status: 'pending', createdAt: daysAgo(1) },
  ],
  progress: [
    post('pg1', 'pj1', 1, '킥오프 · 요구사항 정리', '## 이번 주\n\n- 기존 3개 사이트 현황 분석\n- 통합 구조(라우팅·SSO) 합의\n\n## 다음 주\n\n- 디자인 토큰 정의', 5, 'onTrack', 'u2', '김명지', 'PM', 40),
    post('pg2', 'pj1', 2, '디자인 토큰 / 공용 컴포넌트', '- 색·폰트·간격 토큰 확정\n- Button, Card, Table 완성\n- 다크/라이트 테마 적용', 15, 'onTrack', 'u4', '정하늘', 'PL', 33),
    post('pg3', 'pj1', 3, '셸 + 라우팅 + 권한 뼈대', '- GlobalNav 드롭다운\n- 라우트 가드(`?next=` 복귀)\n- 메뉴 레지스트리', 28, 'onTrack', 'u5', '오서준', 'MEMBER', 26),
    post('pg4', 'pj1', 4, '게시판 엔진 — 일정 지연', '게시판 공통 엔진 설계가 길어졌습니다.\n\n> 위키 이전 작업과 겹쳐 인력이 부족해요. 디자이너 모집 중!', 40, 'risk', 'u2', '김명지', 'PM', 19),
    post('pg5', 'pj1', 5, '자료실 · 스터디 이관', '- 업로드 검증 모듈 완료\n- 스터디 커리큘럼 편집 + 댓글\n- 과제 제출 흐름 연결', 52, 'onTrack', 'u4', '정하늘', 'PL', 12),
    post('pg6', 'pj1', 6, '위키 이전 · 프로젝트 탭', '- 위키 126페이지 이전 완료\n- 프로젝트 페이지 설계 시작', 61, 'onTrack', 'u5', '오서준', 'MEMBER', 5),
    post('pg7', 'pj2', 1, '아키텍처 설계', '- 문제 컨테이너 격리 방식 비교(Docker vs gVisor)\n- 점수 계산 규칙 초안', 10, 'onTrack', 'u5', '오서준', 'PM', 19),
    post('pg8', 'pj2', 2, '인증 / 점수판', '- 로그인 연동\n- 점수판 API', 30, 'onTrack', 'u5', '오서준', 'PM', 12),
    post('pg9', 'pj2', 3, '문제 배포 파이프라인', '- 자동 빌드·배포 스크립트\n- 포트 충돌 이슈로 일부 지연', 55, 'risk', 'u2', '김명지', 'MEMBER', 4),
  ],
})

// ----- 주간 보고서: 요약 + 체크리스트(대시보드용) / 긴 본문(게시판용). 기존 글에는 아래 내용으로 보강한다.
const SEED_REPORTS = {
  pg1: { summary: '3개 사이트 현황 분석 완료, 통합 구조 합의', checklist: [['기존 레포 3개 분석', 1], ['라우팅/SSO 구조 합의', 1], ['일정 수립', 1], ['디자인 토큰 초안', 0]] },
  pg2: { summary: '디자인 토큰과 공용 컴포넌트 확정', checklist: [['색·폰트·간격 토큰', 1], ['Button / Card / Table', 1], ['다크·라이트 테마', 1]] },
  pg3: { summary: '셸·라우팅·권한 뼈대 구축', checklist: [['GlobalNav 드롭다운', 1], ['라우트 가드(?next= 복귀)', 1], ['메뉴 레지스트리', 1], ['모바일 메뉴', 1]] },
  pg4: { summary: '게시판 엔진 설계가 지연됨 — 인력 필요', checklist: [['게시판 공통 엔진', 0], ['공지 게시판', 1], ['선배의 한마디', 0], ['디자이너 모집', 0]] },
  pg5: { summary: '자료실·스터디 이관 진행 중', checklist: [['업로드 검증 모듈', 1], ['스터디 커리큘럼 편집', 1], ['과제 제출 흐름', 1], ['자료실 PDF 미리보기', 0]] },
  pg6: { summary: '위키 이전 완료, 프로젝트 탭 설계 시작', checklist: [['위키 126페이지 이전', 1], ['프로젝트 탭 설계', 1], ['워게임 탭 설계', 0], ['배포 문서', 0]] },
  pg7: { summary: '컨테이너 격리 방식 비교, 점수 규칙 초안', checklist: [['Docker vs gVisor 비교', 1], ['점수 계산 규칙', 1], ['문제 포맷 정의', 0]] },
  pg8: { summary: '인증과 점수판 API 구현', checklist: [['로그인 연동', 1], ['점수판 API', 1], ['팀 기능', 0]] },
  pg9: { summary: '문제 배포 파이프라인 구축 — 포트 충돌 이슈', checklist: [['자동 빌드 스크립트', 1], ['배포 스크립트', 1], ['포트 충돌 해결', 0], ['롤백 절차', 0]] },
}
const SEED_REPOS = { pj1: 'https://github.com/MJSEC-MJU/MJSEC_LMS_FRONT_LMS', pj2: 'https://github.com/MJSEC-MJU/MJSEC-WARGAME-Forge' }

// ----- 워게임 (인스턴스 없음: 출제자가 붙여 넣은 링크/접속 정보 + 플래그 제출). 플래그는 sha256(`${id}:${flag}`) 해시로만 저장.
const seedWargame = () => ({
  challenges: [
    { id: 'wg1', title: '웰컴 플래그', category: 'misc', difficulty: 'easy', points: 50, desc: '워게임에 온 것을 환영합니다. 플래그 제출 방법을 익혀 보세요.\n\n> 플래그는 `MJSEC{welcome_to_mjsec_wargame}` 입니다. 그대로 입력해 보세요!', links: [], connInfo: '', files: [], hint: '', flagFormat: 'MJSEC{...}', flagHash: '8e9661cf0d80e678a73af97afdbb6dc88df68121ff129fa6bcba01d3c87e7194', authorId: 'u1', author: '운영진', createdAt: daysAgo(30) },
    { id: 'wg2', title: 'Cookie Monster', category: 'web', difficulty: 'easy', points: 100, desc: '로그인 없이 관리자 페이지에 들어가 보세요.\n\n쿠키를 잘 살펴보면 단서가 있습니다.', links: [{ label: '문제 서버', url: 'https://example.com/ctf/cookie-monster' }], connInfo: '', files: [], hint: '쿠키 값을 디코딩해 보세요.', flagFormat: 'MJSEC{...}', flagHash: '8f569894161f831d7d204f4e6b1403b78a160551c8638aad3aaf538513f57d42', authorId: 'u5', author: '오서준', createdAt: daysAgo(24) },
    { id: 'wg3', title: 'Baby RSA', category: 'crypto', difficulty: 'medium', points: 250, desc: '작은 공개 지수 e 로 암호화된 메시지입니다. 복호화해서 플래그를 찾으세요.', links: [], connInfo: '', files: [{ name: 'baby_rsa.zip', size: 4200 }], hint: 'e 가 작으면 어떤 일이 생길까요?', flagFormat: 'MJSEC{...}', flagHash: '8f7a795951d5d32c5248b777f99aa8fc6ebbf6115eaa19a428068a976c15e4a0', authorId: 'u4', author: '정하늘', createdAt: daysAgo(20) },
    { id: 'wg4', title: 'Simple Crackme', category: 'rev', difficulty: 'medium', points: 250, desc: '입력한 키가 맞는지 검사하는 바이너리입니다. 올바른 키가 곧 플래그입니다.\n\n`zip` 안에 `crackme` 가 들어 있습니다.', links: [], connInfo: '', files: [{ name: 'crackme.zip', size: 18000 }], hint: '', flagFormat: 'MJSEC{...}', flagHash: 'a4fbc4406c54a8c6db4920187a017226d55bee6cc520e3008f7769732e3bbd39', authorId: 'u2', author: '김명지', createdAt: daysAgo(14) },
    { id: 'wg5', title: 'Stack Smash 101', category: 'pwn', difficulty: 'hard', points: 500, desc: '고전적인 스택 오버플로우 문제입니다. 쉘을 얻어 `flag.txt` 를 읽으세요.', links: [{ label: '문제 안내 페이지', url: 'https://example.com/ctf/stack-smash' }], connInfo: 'nc pwn.example.com 31337', files: [{ name: 'stack_smash.zip', size: 9000 }], hint: '카나리가 없다면 ret 주소를 바로 덮을 수 있습니다.', flagFormat: 'MJSEC{...}', flagHash: '5cfee59b74d57ae807352062045b102ac44ec23029d6c331881f25ebb21e7bab', authorId: 'u5', author: '오서준', createdAt: daysAgo(8) },
    { id: 'wg6', title: 'Hidden in Pixels', category: 'forensics', difficulty: 'easy', points: 100, desc: '평범해 보이는 이미지에 무언가 숨겨져 있습니다.', links: [], connInfo: '', files: [{ name: 'stego.png', size: 52000 }], hint: 'LSB 를 확인해 보세요.', flagFormat: 'MJSEC{...}', flagHash: 'a0980e443b94fe99cfb6921075e1568e0750b110d0308f96e3d9b11cfe5947d8', authorId: 'u1', author: '운영진', createdAt: daysAgo(3) },
  ],
  solves: [
    { id: 's1', challengeId: 'wg1', userId: 'u4', name: '정하늘', points: 50, at: daysAgo(29) },
    { id: 's2', challengeId: 'wg1', userId: 'u5', name: '오서준', points: 50, at: daysAgo(28) },
    { id: 's3', challengeId: 'wg2', userId: 'u4', name: '정하늘', points: 100, at: daysAgo(22) },
    { id: 's4', challengeId: 'wg3', userId: 'u5', name: '오서준', points: 250, at: daysAgo(18) },
    { id: 's5', challengeId: 'wg1', userId: 'u2', name: '김명지', points: 50, at: daysAgo(12) },
    { id: 's6', challengeId: 'wg6', userId: 'u2', name: '김명지', points: 100, at: daysAgo(2) },
  ],
  attempts: [],
})

// ----- 명예의 전당 상세(샘플 데이터). 기존 저장 데이터에는 마이그레이션으로 채운다.
const HOF_DETAIL = {
  h1: { date: '2026-10-18', organizer: '교내 CTF 운영위원회', place: '온라인', detail: '## 대회 개요\n\n교내 학생을 대상으로 열린 CTF 대회입니다. 웹, 포너블, 리버싱, 암호 분야에서 24시간 동안 문제를 풀었습니다.\n\n## 우리 팀의 성과\n\n- 웹·포너블 분야에서 고르게 득점\n- 마지막 1시간에 3위에서 2위로 역전\n\n## 후기\n\n팀원이 분야를 나눠 맡는 연습이 큰 도움이 됐습니다. 풀이는 자료실에 업로드할 예정입니다.' },
  h2: { date: '2026-08-22', organizer: '정보보호 경진대회 조직위원회', place: '오프라인 · 서울', detail: '## 대회 개요\n\n전국 대학생이 참가하는 정보보호 경진대회입니다. 예선 온라인, 본선 오프라인으로 진행됩니다.\n\n## 우리 팀의 성과\n\n- 리버싱 문제를 모두 해결\n- **장려상** 수상\n\n## 후기\n\n본선 현장에서 처음 보는 유형의 문제를 만나 많이 배웠습니다.' },
  h3: { date: '2025-11-09', organizer: 'KISA', place: '온라인', detail: '## 대회 개요\n\n청소년·대학생을 대상으로 한 CTF 대회입니다.\n\n## 우리 팀의 성과\n\n- 암호 문제에서 **First Blood**\n- 종합 3위\n\n## 후기\n\n선배들이 전수해 준 RSA 공격 정리가 결정적이었습니다.' },
  h4: { date: '2025-05-24', organizer: '국제 CTF 조직위원회', place: '온라인', detail: '## 대회 개요\n\n세계적인 규모의 CTF 예선에 동아리 이름으로 처음 출전했습니다.\n\n## 우리 팀의 성과\n\n- 예선 참가 및 완주\n\n## 후기\n\n순위보다 경험이 목표였고, 다음 대회를 위한 준비 목록을 만들었습니다.' },
}

const seedComments = () => [
  { id: 'c1', target: 'notice:p1', userId: 'u2', author: '김명지', role: 'member', body: '모집 기간이 끝나기 전에 지원서 수정도 가능한가요?', createdAt: daysAgo(0.6) },
  { id: 'c2', target: 'notice:p1', userId: 'u1', author: '운영진', role: 'admin', body: '네, 마감 전까지 같은 학번으로 문의 주시면 수정해 드립니다.', createdAt: daysAgo(0.4) },
  { id: 'c3', target: 'week:s1:w2', userId: 'u2', author: '김명지', role: 'member', body: 'DVWA High 단계는 토큰 우회가 필요한가요?', createdAt: daysAgo(2) },
  { id: 'c4', target: 'week:s1:w2', userId: 'u1', author: '운영진', role: 'admin', body: '네, 세션 토큰을 먼저 추출한 뒤 요청에 포함하면 됩니다. 힌트는 다음 세션에서 다룰게요.', createdAt: daysAgo(1.5) },
]
function save() {
  try { localStorage.setItem(LS, JSON.stringify(db)) } catch (e) {
    // 저장 공간 초과: 저장되지 않은 변경이 화면에만 남아 새로고침하면 사라지는 일이 없도록 마지막 저장 상태로 되돌리고 알린다(사진 첨부로 커질 수 있음).
    if (e?.name === 'QuotaExceededError' || e?.code === 22 || e?.code === 1014) { db = undefined; throw bad('브라우저 저장 공간이 부족합니다. 사진 수를 줄이거나 오래된 글의 사진을 지워 주세요. (실서버에서는 파일 저장소를 사용합니다)', 507) }
    /* 그 외(사생활 보호 모드 등)는 무시 */
  }
}
const strip = ({ password, pwHash, ...u }) => u // 비밀번호(해시 포함)는 어떤 응답/세션에도 싣지 않는다

// 프로필 사진: 클라이언트에서 줄인 data URL(jpeg/png/webp)만 허용 (임의 URL·SVG 차단)
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/
const PHOTO_MAX = 150000 // 문자 수 (약 110KB)
// 게시글 첨부 사진: data URL(jpeg/png/webp) 만, 최대 POST_IMG_MAX 장, 장당 POST_IMG_CHARS 문자 이하 (SVG·외부 URL 거부)
function cleanImages(v, max = POST_IMG_MAX) {
  const a = Array.isArray(v) ? v : []
  if (a.length > max) throw bad(`사진은 최대 ${max}장까지 첨부할 수 있습니다.`)
  for (const x of a) if (typeof x !== 'string' || x.length > POST_IMG_CHARS || !PHOTO_RE.test(x)) throw bad('사진은 JPG·PNG·WEBP 이미지만 첨부할 수 있습니다. (자동으로 줄여서 저장됩니다)')
  return a.slice()
}
// 프로필 링크: 최대 6개, http(s) 만. 이름이 없으면 주소의 도메인을 쓴다.
function cleanLinks(v) {
  const a = Array.isArray(v) ? v : []
  const out = []
  for (const x of a) {
    const raw = String(x?.url ?? '').trim(); if (!raw && !String(x?.label ?? '').trim()) continue
    const url = safeHttpUrl(raw); if (!url) throw bad('링크는 http:// 또는 https:// 주소만 입력할 수 있습니다.')
    if (url.length > 300) throw bad('링크가 너무 깁니다.')
    out.push({ label: oneLine(x.label, 20) || new URL(url).hostname.replace(/^www\./, ''), url })
  }
  if (out.length > 6) throw bad('링크는 6개까지 추가할 수 있습니다.')
  return out
}
// 사람의 활동(참여 스터디·프로젝트·워게임). 내 정보와 프로필 모달이 쓴다.
function activityOf(d, id) {
  const studies = d.studies.filter((s) => s.members.some((m) => m.userId === id)).map((s) => { const m = s.members.find((x) => x.userId === id); return { id: s.id, title: s.title, field: s.field, status: s.status, gen: s.gen, period: s.period || '', role: m.role, joinedAt: m.joinedAt || null } })
  const projects = d.projects.filter((p) => p.members.some((m) => m.userId === id)).map((p) => { const m = p.members.find((x) => x.userId === id); return { id: p.id, title: p.title, status: p.status, startDate: p.startDate, weeks: p.weeks, role: m.role, joinedAt: m.joinedAt || null } })
  const sv = d.wargame.solves.filter((x) => x.userId === id)
  return { studies, projects, wargame: { solves: sv.length, points: sv.reduce((a, x) => a + x.points, 0) } }
}
// 테스트 전용(Node 에서만 동작): 창립자 계정을 알려진 데모 자격으로 바꿔 권한 시나리오 테스트가 실제 비밀번호 없이 돌게 한다.
export async function __testFounder() { if (typeof process === 'undefined' || !process.versions?.node) return; const u = load().users.find((x) => x.id === 'u8'); if (u) { delete u.pwHash; Object.assign(u, { username: 'founder', password: 'founder1234' }) } }
const APPLY_RATE = 15
const USERNAME_RE = /^[a-z][a-z0-9_]{3,19}$/
const GITHUB_USER_RE = /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/
function pwPolicy(pw, username) {
  if (pw.length < 8 || pw.length > 64 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw bad('비밀번호는 영문과 숫자를 포함한 8자 이상입니다.')
  if (pw === username) throw bad('아이디와 다른 비밀번호를 사용하세요.')
}
// 비밀번호: PBKDF2-SHA256(무작위 salt, 버전 표시). 옛 형식(sha256 아이디:비밀번호)·데모 평문은 로그인 성공 때 자동으로 새 형식으로 바꾼다.
const PW_ITER = 100000
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const eqStr = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0 }
async function pbkdf2(pw, salt, iter) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256))
}
async function hashPw(pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); return `pbkdf2$${PW_ITER}$${hex(salt)}$${await pbkdf2(pw, salt, PW_ITER)}` }
async function checkPw(u, pw) {
  const h = u.pwHash
  if (h && h.startsWith('pbkdf2$')) { const [, it, salt, want] = h.split('$'); const sb = new Uint8Array(salt.match(/../g).map((x) => parseInt(x, 16))); return eqStr(await pbkdf2(pw, sb, Number(it)), want) }
  return h ? eqStr(await sha256Hex(`${u.username}:${pw}`), h) : eqStr(String(u.password ?? ''), String(pw)) // 옛 형식
}
async function upgradePw(u, pw) { if (!(u.pwHash || '').startsWith('pbkdf2$')) { u.pwHash = await hashPw(pw); delete u.password } }
// 로그인 실패 잠금: 같은 아이디로 5번 틀리면 30초부터 두 배씩(최대 15분) 잠근다. 성공하면 초기화.
const LOGIN_FREE = 5
function loginLock(key) { const f = load().loginFails?.[key]; return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0 }
function loginFail(key) {
  const d = load(); const t = Date.now(); const m = (d.loginFails ||= {})
  for (const k of Object.keys(m)) if ((m[k].last || 0) < t - 36e5) delete m[k] // 1시간 동안 실패가 없으면 기록 정리
  if (Object.keys(m).length > 500) return
  const f = (m[key] ||= { n: 0, until: 0 }); f.n++; f.last = t
  if (f.n >= LOGIN_FREE) f.until = t + Math.min(15 * 60e3, 30e3 * 2 ** (f.n - LOGIN_FREE))
  save()
}
const loginOk = (key) => { const m = load().loginFails; if (m && m[key]) { delete m[key]; save() } }
// 다른 화면(댓글·팀원 목록 등)에서 사용자 사진을 동기적으로 조회 (mock 전용)
export const photoOf = (userId) => (userId ? load().users.find((u) => u.id === userId)?.photo || null : null)

// ----- session
const SESSION = 'mjsec.session.v1'
export const session = {
  get() { try { return JSON.parse(localStorage.getItem(SESSION)) } catch { return null } },
  set(u) { try { localStorage.setItem(SESSION, JSON.stringify({ ...u, at: Date.now() })) } catch { /* noop */ } },
  clear() { try { localStorage.removeItem(SESSION) } catch { /* noop */ } },
}
// 세션에는 사용자 id 만 믿고, 역할·권한(grants)은 항상 저장소의 최신값을 쓴다(운영진이 바꾸면 즉시 반영)
const SESSION_TTL = 7 * 864e5
const DEAD = ['expelled', 'withdrawn', 'pending', 'rejected']
const me = () => { const s = session.get(); if (!s || !s.at || Date.now() - s.at > SESSION_TTL) return null; const u = load().users.find((x) => x.id === s.id); return u && !DEAD.includes(u.role) ? strip(u) : null } // 추방된 계정은 즉시 로그아웃 상태
function need(cond, msg = '권한이 없습니다.') { if (!cond) { const e = new Error(msg); e.status = 403; throw e } }
// 서버측 권한 검사의 모사. LMS 데이터는 member(현역 부원)·admin 만 접근 가능.
function gate(access, feature) {
  const m = me()
  if (m?.mustChangePw) { const e = new Error('임시 비밀번호입니다. 내 정보에서 비밀번호를 먼저 변경하세요.'); e.status = 403; throw e }
  if (!canAccess(access, m?.role || 'guest', m?.grants, feature)) { const e = new Error(m ? '접근 권한이 없습니다.' : '로그인이 필요합니다.'); e.status = m ? 403 : 401; throw e }
}

// ===== projects (PM / PL / 팀원) ==========================================
const cmtFeature = (t) => ({ notice: 'notice', free: 'free', alumni: 'alumni', week: 'study', project: 'project', progress: 'project', wargame: 'wargame' })[String(t).split(':')[0]]
// 댓글 대상 검증: 형식과 실제 존재 여부(없는 글·긴 문자열로 저장소를 채우는 것을 막는다)
const CMT_ID = '[A-Za-z0-9_-]{1,24}'
function cmtTargetCheck(t) {
  const x = String(t); const ok = (c) => { if (!c) throw bad('댓글을 달 수 있는 대상이 아닙니다.', 404) }
  const d = load(); let m
  if ((m = x.match(new RegExp(`^(notice|free|alumni):(${CMT_ID})$`)))) { const r = d[m[1]].find((p) => p.id === m[2]); ok(r && (m[1] !== 'alumni' || r.status === 'approved')); return }
  if ((m = x.match(new RegExp(`^week:(${CMT_ID}):(${CMT_ID})$`)))) { const s = d.studies.find((q) => q.id === m[1]); ok(s && s.weeks.some((w) => w.id === m[2])); return }
  if ((m = x.match(new RegExp(`^project:(${CMT_ID})$`)))) { ok(d.projects.some((p) => p.id === m[1])); return }
  if ((m = x.match(new RegExp(`^progress:(${CMT_ID})$`)))) { ok(d.progress.some((p) => p.id === m[1])); return }
  if ((m = x.match(new RegExp(`^wargame:(${CMT_ID})$`)))) { ok(d.wargame.challenges.some((c) => c.id === m[1])); return }
  throw bad('댓글을 달 수 있는 대상이 아닙니다.', 404)
}
const bad = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e }
const mkey = (m) => m.userId || `n:${m.name}`
const pjRoleOf = (p, uid) => (uid ? p.members.find((m) => m.userId === uid)?.role : null) || null
const PROGRESS_KEYS = Object.keys(PROGRESS_STATUS)
function pjFind(id) { const p = load().projects.find((x) => x.id === id); if (!p) throw bad('프로젝트를 찾을 수 없습니다.', 404); return p }
function pjNeed(p, action) { const u = me(); need(can(action, pjRoleOf(p, u?.id), u?.role)) }
function pjView(p, d) {
  const u = me()
  const posts = d.progress.filter((x) => x.projectId === p.id)
  const latest = [...posts].sort((a, b) => b.week - a.week || +new Date(b.createdAt) - +new Date(a.createdAt))[0]
  return {
    ...p, members: p.members.map((m) => ({ ...m, key: mkey(m) })), myRole: pjRoleOf(p, u?.id),
    percent: latest?.percent ?? 0, lastWeek: latest?.week ?? 0, lastAt: latest?.createdAt ?? null, lastStatus: latest?.status ?? null,
    postCount: posts.length, currentWeek: currentWeek(p), pending: d.projectApps.filter((a) => a.projectId === p.id && a.status === 'pending').length,
  }
}
const cleanList = (v, max, len = 20) => (Array.isArray(v) ? v : []).map((x) => String(x).trim().slice(0, len)).filter(Boolean).slice(0, max)
// GitHub 저장소 URL 정규화: https://github.com/<owner>/<repo> 만 허용
function cleanRepo(v) {
  const t = String(v || '').trim(); if (!t) return ''
  const m = t.match(/^https:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/)
  if (!m || m[1] === '.' || m[2] === '.' || m[1] === '..' || m[2] === '..') throw bad('GitHub 저장소 주소는 https://github.com/<소유자>/<저장소> 형식이어야 합니다.')
  return `https://github.com/${m[1]}/${m[2]}`
}
function pjClean(d) {
  const title = String(d.title || '').trim()
  if (title.length < 2 || title.length > 60) throw bad('프로젝트 이름은 2~60자입니다.')
  const weeks = Number(d.weeks); const max = Number(d.maxMembers)
  if (!(weeks >= 1 && weeks <= 52)) throw bad('총 주차는 1~52 사이입니다.')
  if (!(max >= 2 && max <= 20)) throw bad('최대 인원은 2~20명입니다.')
  const start = new Date(d.startDate); if (isNaN(start)) throw bad('시작일을 입력하세요.')
  return {
    title, summary: String(d.summary || '').trim().slice(0, 200), desc: String(d.desc || '').slice(0, 10000),
    tags: cleanList(d.tags, 6), lookingFor: cleanList(d.lookingFor, 8, 30), weeks: Math.floor(weeks), maxMembers: Math.floor(max),
    startDate: start.toISOString(), status: ['planning', 'active', 'done'].includes(d.status) ? d.status : 'planning', recruiting: !!d.recruiting && d.status !== 'done',
    repoUrl: cleanRepo(d.repoUrl),
  }
}
// 댓글(target = project:<id> / progress:<postId>)을 PM·PL 이 정리할 수 있는지
function pjModeratesTarget(target, uid) {
  if (!uid) return false
  const [kind, id] = target.split(':'); const d = load()
  const pid = kind === 'project' ? id : kind === 'progress' ? d.progress.find((x) => x.id === id)?.projectId : null
  const p = pid && d.projects.find((x) => x.id === pid)
  return !!p && can('moderate', pjRoleOf(p, uid))
}

// ===== study (멘토 / 멘티) ================================================
const skey = (m) => m.userId || `n:${m.name}`
const stRoleOf = (s, uid) => (uid ? s.members.find((m) => m.userId === uid)?.role : null) || null
// 기존 데이터(멤버가 이름 문자열)를 {userId, name, role} 로 정규화
function normStudy(s, users) {
  if (s.id === 's2' && s.mentor === '박선배') s.mentor = '정하늘' // 졸업생은 LMS 를 쓸 수 없어 현역 부원으로 조정(데모 시드)
  const byName = (n) => users.find((u) => u.name === n && (u.role === 'member' || u.role === 'admin'))?.id || null
  s.members = (s.members || []).map((m) => (typeof m === 'string' ? { userId: byName(m), name: m, role: 'mentee' } : m))
  if (!s.members.some((m) => m.role === 'mentor')) s.members.unshift({ userId: byName(s.mentor), name: s.mentor, role: 'mentor' })
}
function stFind(id) { const s = load().studies.find((x) => x.id === id); if (!s) throw bad('스터디를 찾을 수 없습니다.', 404); return s }
// 신입부원(운영진 아님)이 참여하지 않은 스터디는 보이지 않는다.
function stHidden(s) { const u = me(); return !!u && u.role !== 'admin' && gradeKey(u) === 'newbie' && !stRoleOf(s, u.id) }
function stNeed(s, action) { const u = me(); need(canStudy(action, stRoleOf(s, u?.id), u?.role)) }
function stView(s, d) {
  const u = me()
  return {
    ...s, members: s.members.map((m) => ({ ...m, key: skey(m) })), mentor: s.members.find((m) => m.role === 'mentor')?.name || s.mentor,
    myRole: stRoleOf(s, u?.id), myJoin: d.studyJoins.find((j) => j.studyId === s.id && j.userId === u?.id && j.status === 'pending') || null,
    pending: d.studyJoins.filter((j) => j.studyId === s.id && j.type === 'application' && j.status === 'pending').length,
  }
}

// ===== wargame helpers ====================================================
async function sha256Hex(str) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
function wgFind(id) { const c = load().wargame.challenges.find((x) => x.id === id); if (!c) throw bad('문제를 찾을 수 없습니다.', 404); return c }
// 클라이언트에는 flagHash 를 포함한 어떤 플래그 정보도 내려주지 않는다.
function wgPub(c, d, u) {
  const { flagHash, ...rest } = c
  const solves = d.wargame.solves.filter((s) => s.challengeId === c.id)
  return { ...rest, solveCount: solves.length, solved: !!(u && solves.some((s) => s.userId === u.id)), mine: u?.id === c.authorId, firstBlood: solves[0]?.name || null }
}
function wgClean(d) {
  const title = String(d.title || '').trim()
  if (title.length < 2 || title.length > 60) throw bad('문제 이름은 2~60자입니다.')
  if (!WG_CATEGORIES[d.category]) throw bad('분류를 선택하세요.')
  if (!WG_DIFFICULTY[d.difficulty]) throw bad('난이도를 선택하세요.')
  const points = Number(d.points || WG_DIFFICULTY[d.difficulty].points)
  if (!Number.isInteger(points) || points < WG_POINTS.min || points > WG_POINTS.max) throw bad(`점수는 ${WG_POINTS.min}~${WG_POINTS.max} 사이의 정수입니다.`)
  const links = (Array.isArray(d.links) ? d.links : []).filter((l) => String(l.url || '').trim()).map((l) => {
    const url = safeHttpUrl(l.url); if (!url) throw bad('문제 링크는 http(s) 주소만 가능합니다.')
    return { label: String(l.label || '').trim().slice(0, 30), url }
  })
  if (links.length > WG_MAX_LINKS) throw bad(`링크는 ${WG_MAX_LINKS}개까지입니다.`)
  const files = (Array.isArray(d.files) ? d.files : []).map((f) => ({ name: String(f.name || '').slice(0, 100), size: Number(f.size) || 0 }))
  if (files.length > WG_MAX_FILES) throw bad(`첨부 파일은 ${WG_MAX_FILES}개까지입니다.`)
  for (const f of files) { if (!UPLOAD_ALLOWED.includes(f.name.split('.').pop().toLowerCase())) throw bad(`허용되지 않는 파일 형식입니다: ${f.name}`); if (f.size > UPLOAD_MAX) throw bad('파일은 20MB 이하여야 합니다.') }
  return { title, category: d.category, difficulty: d.difficulty, points, desc: String(d.desc || '').slice(0, 10000), links, connInfo: String(d.connInfo || '').trim().slice(0, 200), files, hint: String(d.hint || '').slice(0, 500), flagFormat: String(d.flagFormat || '').trim().slice(0, 40) }
}

// 자유게시판 시드(샘플)
const seedFree = () => [
  { id: 'f1', title: '이번 주 스터디 끝나고 같이 저녁 드실 분?', body: '웹 해킹 스터디 끝나고 **학교 앞에서 저녁** 같이 먹을까 해요.\n\n- 시간: 수요일 19:00\n- 장소: 정문 근처 (댓글로 정해요)\n\n편하게 댓글 남겨 주세요!', pinned: false, author: '정하늘', authorId: 'u4', createdAt: daysAgo(1.2), views: 21 },
  { id: 'f2', title: 'CTF 처음 나가는데 팀 구성 어떻게 하나요?', body: '다음 달 교내 CTF에 처음 나가 보려고 합니다.\n\n분야가 겹치지 않게 팀을 짜는 게 좋을까요, 아니면 같은 분야끼리 깊게 파는 게 좋을까요? 경험 있으신 분들 조언 부탁드려요.', pinned: false, author: '오서준', authorId: 'u5', createdAt: daysAgo(3), views: 48 },
  { id: 'f3', title: '자유게시판 이용 안내', body: '자유롭게 이야기하는 공간입니다. 질문, 잡담, 후기 무엇이든 좋아요.\n\n- 서로 존중하는 말투를 써 주세요.\n- 개인정보와 계정 정보는 올리지 마세요.\n- 허가받지 않은 대상에 대한 공격 방법 공유는 금지입니다.', pinned: true, author: '운영진', authorId: 'u1', createdAt: daysAgo(10), views: 90 },
]

// ===== 입부 신청: 기수별 모집 공고(round) + 계정 생성 + 위키 프로필 =====
const DEFAULT_RECRUIT_DESC = `MJSEC은 명지대학교 정보보안 동아리입니다. 호기심과 끈기만 있으면 전공은 상관없어요.

- 웹·시스템·암호·리버싱 스터디와 CTF 참가
- 프로젝트와 워게임 제작
- 신청서에 적은 **위키 프로필**은 가입 즉시 해당 기수 위키에 올라갑니다.`
const pad2 = (n) => String(n).padStart(2, '0')
const dateStr = (offsetDays = 0) => { const d = new Date(Date.now() + offsetDays * 86400000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` }
// closed → 마감 / 시작 전 → upcoming / 기간 내 → open / 기간 지남 → ended
function roundStatus(r) { const t = dateStr(0); return r.closed ? 'closed' : t < r.start ? 'upcoming' : t > r.end ? 'ended' : 'open' }
const validDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
// 위키 기수 항목을 보장(없으면 새로 만든다). 기수 id 를 돌려준다.
async function ensureGen(num, term) {
  const id = genId(num); const base = await wikiBase(); const e = load().wikiEdits
  e.gens = e.gens || {}; e.gensDeleted = e.gensDeleted || []
  e.gensDeleted = e.gensDeleted.filter((x) => x !== id)
  if (!base.generations.some((g) => g.id === id) && !e.gens[id]) e.gens[id] = { id, label: `${num}기`, term: term || genTerm(num) }
  return id
}
const oneLine = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
// 신청서의 위키 프로필 입력을 정리·검증 (한 줄 항목은 줄바꿈 제거 → 마크다운 구조 주입 방지)
// 신청서에서 온 자유 텍스트는 위키에 곧바로 공개되므로 HTML·마크다운 링크/이미지·주소를 걷어 낸다(스팸·피싱 링크 방지). 링크는 승인 뒤 부원이 직접 편집한다.
const plainText = (v) => String(v ?? '').replace(/[<>\[\]`]/g, '').replace(/(https?:\/\/|www\.)\S+/gi, '(링크 생략)')
function wikiClean(w = {}) {
  w = { ...w, intro: plainText(w.intro), interests: plainText(w.interests), region: plainText(w.region), likes: plainText(w.likes), hobby: plainText(w.hobby) }
  const intro = String(w.intro || '').trim()
  if (!intro || intro.length > 300) throw bad('위키 개요(자기소개)는 1~300자로 입력하세요.')
  const mbti = oneLine(w.mbti, 4).toUpperCase()
  if (mbti && !/^[EI][NS][TF][JP]$/.test(mbti)) throw bad('MBTI는 ENFP 처럼 4글자로 입력하세요.')
  let github = oneLine(w.github, 60); if (github && !github.includes('/')) github = `https://github.com/${github}`
  if (github && !GITHUB_USER_RE.test(github)) throw bad('GitHub 는 아이디 또는 https://github.com/아이디 형식만 가능합니다.')
  const likes = String(w.likes || '').split(/\r?\n/).map((x) => oneLine(x, 60)).filter(Boolean).slice(0, 5)
  return { intro, mbti, interests: oneLine(w.interests, 80), region: oneLine(w.region, 20), likes, hobby: oneLine(w.hobby, 100), github }
}
// 위키 프로필 본문 (wiki.mjsec.kr 멤버 문서 형식: 개요 / 기본 정보 / 좋아하는 것 / 활동 기록 / 취미)
function wikiBody(a, w, term) {
  const gh = w.github ? `\n[GitHub](${w.github})\n` : ''
  return `## 개요

${w.intro}

## 기본 정보

-   이름: ${a.name}
-   전공: ${a.dept}
-   역할: 신입 부원
-   MBTI: ${w.mbti}
-   관심분야: ${w.interests}
-   사는지역: ${w.region}
${gh}
## 좋아하는 것 / 취향

${w.likes.map((x) => `-   ${x}`).join('\n')}

## 활동 기록

-   ${term} MJSEC 입부

## 취미

${w.hobby}
`
}
// 위키에 프로필 문서를 만든다 (해당 기수 디렉터리에 바로 노출). 같은 이름이 있으면 학번 뒷 4자리를 붙인다.
async function wikiPublish(a) {
  const id = await ensureGen(a.gen); const base = await wikiBase(); const e = load().wikiEdits
  const taken = (p) => !e.deleted.includes(p) && (e.pages[p] || base.pages[p])
  let path = `members/${id}/${a.name}`
  if (taken(path)) path = `members/${id}/${a.name}(${a.studentNo.slice(-4)})`
  if (taken(path)) throw bad('위키에 같은 이름의 문서가 있어 게시할 수 없습니다.', 409)
  e.deleted = e.deleted.filter((x) => x !== path)
  e.pages[path] = { title: path.split('/')[2], body: wikiBody(a, a.wiki, e.gens?.[id]?.term || genTerm(a.gen)), updatedBy: '입부 신청', updatedAt: now() }
  return path
}

// ===== 계정 ↔ 위키 연결 =====
const wikiExists = (base, e, p) => !e.deleted.includes(p) && (e.pages[p] || base.pages[p])
// 이 계정의 위키 문서: 계정에 연결된 경로(wikiPath)가 있으면 그것, 없으면 같은 기수의 같은 이름 문서(없으면 전체에서 유일한 같은 이름 문서)
async function wikiLookup(u) {
  const base = await wikiBase(); const e = load().wikiEdits
  if (u.wikiPath && wikiExists(base, e, u.wikiPath)) return { path: u.wikiPath, page: e.pages[u.wikiPath] || base.pages[u.wikiPath] }
  const gid = genId(u.gen); const cands = []
  for (const p of new Set([...Object.keys(base.pages), ...Object.keys(e.pages)])) {
    if (!p.startsWith('members/') || !wikiExists(base, e, p)) continue
    if ((e.pages[p] || base.pages[p]).title === u.name) cands.push(p)
  }
  const same = cands.filter((p) => p.split('/')[1] === gid)
  const pick = same.length === 1 ? same[0] : (!same.length && cands.length === 1 ? cands[0] : null)
  return pick ? { path: pick, page: e.pages[pick] || base.pages[pick] } : null
}
// 위키 문서 → 그 문서의 주인 계정 id (없으면 null)
function wikiOwner(path, page) {
  const gid = path.split('/')[1]
  return load().users.find((x) => ['member', 'alumni', 'admin'].includes(x.role) && (x.wikiPath === path || (x.name === page.title && genId(x.gen) === gid)))?.id || null
}
// '## 개요' 첫 문단 요약 (마크다운/HTML 형식 모두)
function introOf(body) {
  const plain = String(body || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;|&nbsp;/g, ' ')
  const m = /개요\s*([\s\S]*?)(?=\s*(?:기본 정보|##|$))/.exec(plain)
  return (m?.[1] || '').replace(/[#*_`>\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220)
}
// 현재 로그인한 사람이 이 문서를 편집할 수 있는가 (권한 + 신입부원·졸업생은 본인 문서만)
async function wikiCanEdit(u, path) {
  if (!u || !canAccess('member', u.role, u.grants, 'wikiEdit')) return false
  if (!wikiOwnOnly(u)) return true
  const own = await wikiLookup(u); return !!own && own.path === path
}

// 명예의 전당 기록 정리/검증 (허용 필드만). members 는 배열 또는 쉼표·줄바꿈으로 구분한 문자열.
function hofClean(d) {
  const year = Number(d.year); if (!Number.isInteger(year) || year < 2000 || year > 2100) throw bad('연도는 2000~2100 사이의 숫자입니다.')
  const event = oneLine(d.event, 80); if (event.length < 2) throw bad('대회·성과 이름은 2~80자입니다.')
  const rank = oneLine(d.rank, 20); if (!rank) throw bad('순위·성과(예: 1위, 대상, 장려상)를 입력하세요.')
  const members = (Array.isArray(d.members) ? d.members : String(d.members || '').split(/[,\n]/)).map((x) => oneLine(x, 20)).filter(Boolean)
  if (members.length > 20) throw bad('팀원은 20명까지입니다.')
  const detail = String(d.detail || ''); if (detail.length > 10000) throw bad('상세 내용은 10000자 이내입니다.')
  return { year, event, rank, team: oneLine(d.team, 40), members, desc: oneLine(d.desc, 200), date: oneLine(d.date, 40), organizer: oneLine(d.organizer, 60), place: oneLine(d.place, 60), detail, ...('images' in d ? { images: cleanImages(d.images) } : {}) }
}

// 보안 채용공고·부트캠프 공지 예시(데모용 샘플. 실제 공고는 운영진이 직접 등록한다)
function seedNoticeExtra() {
  return [
    { id: 'j1', category: 'job', title: '[예시] 보안 관제(SOC) 신입 채용 공고', org: '예시 보안기업', deadline: dateStr(20), link: '', body: '이 글은 **예시**입니다. 운영진이 실제 보안 채용공고를 이 탭에 등록합니다.\n\n- 직무: 보안 관제 / 모의해킹 / 취약점 분석\n- 우대: CTF 경험, 정보보안기사', author: '운영진', createdAt: daysAgo(2), pinned: false, important: false, views: 54 },
    { id: 'c1', category: 'ctf', title: '[예시] 교외 CTF 대회 참가자 모집', org: '예시 주최측', deadline: dateStr(10), link: '', body: '이 글은 **예시**입니다. 운영진이 외부 CTF 대회·행사 소식을 이 탭에 등록합니다.\n\n- 팀 구성과 참가 신청은 댓글이나 자유게시판에서 모아 보세요.', author: '운영진', createdAt: daysAgo(1), pinned: false, important: false, views: 63 },
    { id: 'b1', category: 'bootcamp', title: '[예시] 보안 부트캠프 참가자 모집', org: '예시 교육기관', deadline: dateStr(30), link: '', body: '이 글은 **예시**입니다. 운영진이 정보보안 관련 부트캠프·교육 소식을 이 탭에 등록합니다.\n\n- 기간·비용·지원 자격은 공고 링크에서 확인하세요.', author: '운영진', createdAt: daysAgo(4), pinned: false, important: false, views: 41 },
  ]
}

// ===== 활동 사진 (동아리 갤러리 · 스터디 사진) =====
// 한 번에 여러 장을 올리면 사진마다 한 건씩 저장한다(공통 설명 1개). 허용 필드만 저장하고 작성자·시각은 서버가 정한다.
const GALLERY_BATCH = 10, GALLERY_TOTAL = 400, STUDY_PHOTO_TOTAL = 100
function photoBatch(data, total, cur) {
  const images = cleanImages(data?.images, GALLERY_BATCH)
  if (!images.length) throw bad('올릴 사진을 선택하세요.')
  if (cur + images.length > total) throw bad(`사진은 최대 ${total}장까지 올릴 수 있습니다. 오래된 사진을 지워 주세요.`, 409)
  return { images, caption: oneLine(data?.caption, 100) }
}
function photoRecs(m, b) { return b.images.map((src) => ({ id: uid(), src, caption: b.caption, authorId: m.id, author: m.name, createdAt: now() })) }

// ===== 소개 페이지 (회장·부회장·창립자가 수정) =====
const ABOUT_DEFAULT = {
  headline: '명지대학교 정보보안 동아리 MJSEC은 공격을 이해하고 방어를 설계하는 학생들의 모임입니다.',
  values: [
    { title: '호기심', desc: '왜 동작하는지, 어떻게 깨지는지 끝까지 파고듭니다.' },
    { title: '공유', desc: '푼 문제와 배운 것은 자료로 남겨 다음 기수에게 넘깁니다.' },
    { title: '윤리', desc: '배운 기술은 허가된 환경에서만, 지키기 위해 사용합니다.' },
  ],
  fields: ['웹 해킹', '시스템/포너블', '리버싱', '암호', '포렌식', '모의해킹', '클라우드 보안'],
  body: '', images: [], updatedBy: '', updatedAt: '',
}
function aboutClean(d) {
  const headline = String(d.headline || '').replace(/\s+/g, ' ').trim()
  if (!headline || headline.length > 200) throw bad('소개 문구는 1~200자입니다.')
  const values = (Array.isArray(d.values) ? d.values : []).map((v) => ({ title: oneLine(v?.title, 20), desc: oneLine(v?.desc, 120) })).filter((v) => v.title)
  if (!values.length || values.length > 6) throw bad('핵심 가치는 1~6개입니다.')
  const fields = (Array.isArray(d.fields) ? d.fields : String(d.fields || '').split(/[,\n]/)).map((x) => oneLine(x, 20)).filter(Boolean)
  if (fields.length > 12) throw bad('활동 분야는 12개까지입니다.')
  const body = String(d.body || ''); if (body.length > 5000) throw bad('동아리 이야기는 5000자 이내입니다.')
  return { headline, values, fields, body, ...('images' in d ? { images: cleanImages(d.images) } : {}) }
}

// 게시판 엔진은 허용된 게시판만 다룬다 (클라이언트가 보낸 이름을 저장소 키로 그대로 쓰지 않는다)
const LIB_CATS = ['seminar', 'study']
const BOARD_KEYS = ['notice', 'alumni', 'free']
const NOTICE_CATS = ['club', 'ctf', 'job', 'bootcamp']
function boardCol(board) { if (!BOARD_KEYS.includes(board)) throw bad('존재하지 않는 게시판입니다.', 404); return board }
// 저장할 필드를 허용 목록으로 정리: 상태·작성자·조회수 같은 값은 클라이언트가 정할 수 없고, 고정/중요 표시는 운영진만
function boardClean(m, board, data) {
  const title = String(data.title || '').trim(); const body = String(data.body || '')
  if (!title || title.length > 120) throw bad('제목은 1~120자입니다.')
  if (!body.trim() || body.length > 20000) throw bad('본문은 1~20000자입니다.')
  const c = { title, body }
  if (board === 'notice') { // 공지 분류: 동아리 공지 / 보안 채용공고 / 부트캠프 (채용·부트캠프는 기관·마감일·링크를 함께 적는다)
    c.category = NOTICE_CATS.includes(data.category) ? data.category : 'club'
    if (c.category === 'club') { c.org = ''; c.deadline = ''; c.link = '' } else {
      c.org = oneLine(data.org, 60)
      const dl = String(data.deadline || '').trim(); if (dl && !/^\d{4}-\d{2}-\d{2}$/.test(dl)) throw bad('마감일은 YYYY-MM-DD 형식입니다.'); c.deadline = dl
      const lk = String(data.link || '').trim(); if (lk && !safeHttpUrl(lk)) throw bad('신청·상세 링크는 http(s) 주소만 가능합니다.'); c.link = lk ? safeHttpUrl(lk) : ''
    }
  }
  if (m.role === 'admin') { c.pinned = !!data.pinned; c.important = !!data.important }
  if (board === 'alumni') { c.org = String(data.org || '').trim().slice(0, 60); c.showOrg = data.showOrg !== false; c.showName = data.showName !== false }
  if ('images' in data) c.images = cleanImages(data.images) // 수정 시 images 를 보내지 않으면 기존 사진 유지
  return c
}

// 등급 부여 — 모든 경로(setRole / setGrade / appointVice)가 이 함수 하나로 규칙을 강제한다.
const SUB_N = { newbie: 1, associate: 2, regular: 3 }
function assignGrade(a, id, key) {
  need(a?.role === 'admin')
  if (!(key in GRADE_RANK)) throw bad('잘못된 등급입니다.')
  if (id === a.id) throw bad('자신의 등급은 바꿀 수 없습니다.')
  const d = load()
  const u = d.users.find((x) => x.id === id); if (!u || !['member', 'alumni', 'admin'].includes(u.role)) throw bad('사용자를 찾을 수 없습니다.', 404)
  need(rankOf(u) < rankOf(a), u.post === 'founder' ? '창립자 등급은 변경할 수 없습니다.' : u.post === 'president' ? '회장은 [회장 권한 위임]으로만 바꿀 수 있습니다.' : '자신보다 같거나 높은 등급의 계정은 변경할 수 없습니다.')
  if (key === 'president') throw bad('회장은 [회장 권한 위임·지정]으로만 정할 수 있습니다.')
  if (key === 'founder') need(a.post === 'founder', '창립자 지정은 창립자만 할 수 있습니다.')
  else need(GRADE_RANK[key] < rankOf(a), '이 등급을 부여할 권한이 없습니다. (운영진 권한 부여는 부회장 이상, 부회장 임명은 회장·창립자만 가능)')
  delete u.post; delete u.presidentTerm
  if (key === 'founder') { u.role = 'admin'; u.post = 'founder'; delete u.grants }
  else if (key === 'vice') { d.users.forEach((x) => { if (x.post === 'vice') delete x.post }); u.role = 'admin'; u.post = 'vice'; delete u.grants } // 부회장은 한 명
  else if (key === 'admin') { u.role = 'admin'; delete u.grants }
  else if (key === 'alumni') { u.role = 'alumni'; u.grants = cleanGrants(u.grants).length ? cleanGrants(u.grants) : [...ALUMNI_DEFAULT_GRANTS] }
  else { // 정회원/준회원/신입부원 직접 지정('member' = 가입 학기로 자동 계산)
    u.role = 'member'; delete u.grants
    if (key === 'member') delete u.gradeSet; else u.gradeSet = { n: SUB_N[key], at: now() }
  }
  save()
}

export const api = {
  async login(username, password) {
    await delay(300)
    const uname = String(username || '').trim().toLowerCase().slice(0, 40)
    const wait = loginLock(uname); if (wait) throw bad(`로그인 시도가 너무 많습니다. ${wait}초 뒤에 다시 시도해 주세요.`, 429)
    const cand = load().users.find((x) => x.username === uname || x.username === String(username || '').trim())
    const ok = cand && (await checkPw(cand, String(password ?? '')))
    const u = ok ? cand : null
    if (!u) loginFail(uname); else { loginOk(uname); await upgradePw(u, String(password)); save() }
    if (u && u.role === 'pending') throw bad('입부 신청 심사 중입니다. 합격하면 로그인할 수 있습니다.', 403)
    if (u && u.role === 'expelled') throw bad('이 계정은 동아리에서 제명되어 로그인할 수 없습니다. 문의는 운영진에게 해 주세요.', 403)
    if (u && u.role === 'rejected') throw bad('입부 신청이 받아들여지지 않았거나 취소되었습니다. 다시 신청하거나 운영진에게 문의해 주세요.', 403)
    if (!u) { const e = new Error('아이디 또는 비밀번호가 올바르지 않습니다.'); e.status = 401; throw e }
    if (u.role === 'withdrawn') { const e = new Error('아이디 또는 비밀번호가 올바르지 않습니다.'); e.status = 401; throw e }
    const s = strip(u); session.set(s); return s
  },
  async logout() { session.clear() },
  async refreshMe() { const u = me(); if (!u) { session.clear(); return null } session.set(u); return u },
  // 내 프로필 편집: 보낸 항목만 수정(사진·학과·한줄소개·GitHub). 이름·학번은 다른 기록에 복사돼 있어 운영진만 바꿀 수 있다.
  async updateProfile(d) {
    await delay(200); const m = me(); need(m, '로그인이 필요합니다.')
    const patch = {}
    if ('photo' in d) {
      if (d.photo !== null && (typeof d.photo !== 'string' || d.photo.length > PHOTO_MAX || !PHOTO_RE.test(d.photo))) throw bad('사진은 JPG·PNG·WEBP 이미지만 가능합니다.')
      patch.photo = d.photo
    }
    if ('dept' in d) { const v = String(d.dept ?? '').trim(); if (v.length > 30) throw bad('학과는 30자 이내입니다.'); patch.dept = v }
    if ('bio' in d) { const v = String(d.bio ?? '').trim(); if (v.length > 100) throw bad('한줄소개는 100자 이내입니다.'); patch.bio = v }
    if ('github' in d) {
      let v = String(d.github ?? '').trim(); if (v && !v.includes('/')) v = `https://github.com/${v}` // 아이디만 써도 됨
      if (v && !GITHUB_USER_RE.test(v)) throw bad('GitHub 는 아이디 또는 https://github.com/아이디 형식만 가능합니다.')
      patch.github = v
    }
    if ('links' in d) patch.links = cleanLinks(d.links)
    Object.assign(load().users.find((u) => u.id === m.id), patch); save()
    const s = me(); session.set(s); return s
  },
  // 내 활동: 참여 중인 스터디·프로젝트·워게임 점수
  async myActivity() { const m = me(); if (!m) throw bad('로그인이 필요합니다.', 401); return activityOf(load(), m.id) },
  async changePassword({ current, next }) {
    await delay(300); const m = me(); need(m, '로그인이 필요합니다.')
    const u = load().users.find((x) => x.id === m.id)
    if (!(await checkPw(u, String(current || '')))) throw bad('현재 비밀번호가 올바르지 않습니다.', 403)
    pwPolicy(String(next || ''), u.username)
    if (await checkPw(u, String(next))) throw bad('현재와 다른 비밀번호를 사용하세요.')
    u.pwHash = await hashPw(String(next)); delete u.password; delete u.mustChangePw; save(); const s = me(); if (s) session.set(s); return true
  },

  // news
  async newsToday() {
    await delay(100)
    const d = load(); const on = new Set(d.sources.filter((s) => s.on).map((s) => s.name))
    return d.news.filter((n) => n.on && (on.has(n.source) || !d.sources.some((s) => s.name === n.source)))
  },
  async sources() { return load().sources },
  async toggleSource(key) { need(me()?.role === 'admin'); const s = load().sources.find((x) => x.key === key); s.on = !s.on; save(); return s },

  // generic boards (notice / alumni)
  async boardList(board, { page = 1, size = 8, q = '', filter = {} } = {}) {
    boardCol(board); gate('member', board)
    await delay()
    let rows = [...load()[board]]
    const m = me()
    if (board === 'alumni') rows = rows.filter((r) => r.status === 'approved' || m?.role === 'admin' || r.authorId === m?.id)
    if (q) rows = rows.filter((r) => (r.title + r.body).toLowerCase().includes(q.toLowerCase()))
    if (filter.gen) rows = rows.filter((r) => String(r.gen) === String(filter.gen))
    if (board === 'notice' && filter.category) rows = rows.filter((r) => (r.category || 'club') === filter.category)
    rows.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || +new Date(b.createdAt) - +new Date(a.createdAt))
    return { total: rows.length, items: rows.slice((page - 1) * size, page * size) }
  },
  async boardGet(board, id, { view = true } = {}) {
    boardCol(board); gate('member', board)
    await delay()
    const r = load()[board].find((x) => x.id === id)
    if (!r) { const e = new Error('게시글을 찾을 수 없습니다.'); e.status = 404; throw e }
    if (view) { r.views = (r.views || 0) + 1; save() }
    return { ...r }
  },
  // 글 저장(새 글/수정). role: 이 게시판의 작성 권한(admin | alumni | any). 'any' = 해당 게시판을 이용할 수 있는 사람 누구나.
  async boardSave(board, data, role) {
    boardCol(board); await delay(260)
    const m = me(); need(m)
    if (role === 'alumni') need(canAccess('alumniWrite', m.role, m.grants), '운영진이 부여한 권한이 필요합니다.') // 졸업생은 grants 에 alumniWrite 가 있어야 작성
    else if (role === 'any') gate('member', board)
    else need(m.role === role || m.role === 'admin')
    const d = load()
    if (data.id) { // 수정: 작성자 본인 또는 운영진
      const t = d[board].find((x) => x.id === data.id); need(t && (m.role === 'admin' || t.authorId === m.id))
      Object.assign(t, boardClean(m, board, data))
    } else {
      const c = boardClean(m, board, data)
      const rec = { ...c, images: c.images || [], id: uid(), author: board === 'alumni' && c.showName === false ? `${m.gen}기 졸업생` : m.name, authorId: m.id, createdAt: now(), views: 0 }
      if (board === 'alumni') { rec.status = m.role === 'admin' ? 'approved' : 'pending'; rec.gen = m.gen }
      d[board].unshift(rec)
    }
    save(); return true
  },
  // 삭제: 운영진은 모든 글, 자유게시판은 작성자 본인도 가능. 글에 달린 댓글도 함께 정리한다.
  async boardDelete(board, id) {
    boardCol(board); const m = me(); need(m)
    const d = load(); const r = d[board].find((x) => x.id === id); if (!r) throw bad('게시글을 찾을 수 없습니다.', 404)
    if (m.role !== 'admin') { gate('member', board); need(board === 'free' && r.authorId === m.id) }
    d[board] = d[board].filter((x) => x.id !== id)
    d.comments = d.comments.filter((c) => c.target !== `${board}:${id}`)
    save()
  },
  async alumniApprove(id, status) { need(me()?.role === 'admin'); load().alumni.find((x) => x.id === id).status = status; save() },

  // library
  async libraryList({ cat, tag, q, sort = 'new' } = {}) {
    gate('member', 'library')
    await delay()
    const m = me(); let rows = [...load().library]
    if (!m) rows = rows.filter((r) => r.public)
    if (cat) rows = rows.filter((r) => r.cat === cat)
    if (tag) rows = rows.filter((r) => Array.isArray(r.tags) && r.tags.includes(tag))
    if (q) rows = rows.filter((r) => (r.title + r.desc).toLowerCase().includes(q.toLowerCase()))
    rows.sort((a, b) => (sort === 'hot' ? b.views - a.views : +new Date(b.createdAt) - +new Date(a.createdAt)))
    return rows
  },
  // 자료 등록: 허용 필드만 저장. 비공개가 기본이고 공개 전환(public)은 운영진만 한다.
  async libraryAdd(d) {
    gate('member', 'library'); await delay(500); const m = me(); need(m)
    const title = oneLine(d?.title, 100); if (title.length < 2) throw bad('제목은 2~100자입니다.')
    const cat = LIB_CATS.includes(d?.cat) ? d.cat : 'study'
    const tags = [...new Set((Array.isArray(d?.tags) ? d.tags : []).map((x) => oneLine(x, 20)).filter(Boolean))].slice(0, 10)
    const fileName = String(d?.fileName || '').trim().slice(0, 100); const kind = fileName.split('.').pop().toLowerCase()
    if (!fileName || !UPLOAD_ALLOWED.includes(kind)) throw bad('허용되지 않는 파일 형식입니다.')
    const size = Number(d?.size); if (!Number.isFinite(size) || size < 0 || size > UPLOAD_MAX) throw bad('파일은 20MB 이하여야 합니다.')
    load().library.unshift({ title, desc: String(d?.desc || '').slice(0, 500), cat, tags, kind, fileName, size, public: m.role === 'admin' && d?.public === true, id: uid(), author: m.name, authorId: m.id, gen: m.gen, views: 0, createdAt: now() }); save()
  },
  async libraryView(id) { gate('member', 'library'); const r = load().library.find((x) => x.id === id); if (r) { r.views = (r.views || 0) + 1; save() } },

  // study / assignments
  // 신입부원은 본인이 참여하는 스터디만 본다. 준회원·정회원·운영진은 전체 열람.
  async studies() { gate('member', 'study'); await delay(); const d = load(); return d.studies.filter((s) => !stHidden(s)).map((s) => stView(s, d)) },
  async study(id) { gate('member', 'study'); await delay(); const d = load(); const s = d.studies.find((x) => x.id === id); if (s && stHidden(s)) throw bad('신입부원은 참여 중인 스터디만 볼 수 있습니다.', 403); return s ? stView(s, d) : undefined },
  // 스터디 정보 수정(운영진·해당 스터디 멘토) / 삭제(운영진)
  async studyUpdate(id, data) {
    gate('member', 'study'); await delay(200); const s = stFind(id); stNeed(s, 'editInfo')
    const title = String(data?.title ?? s.title).trim(); if (title.length < 2 || title.length > 60) throw bad('스터디 이름은 2~60자입니다.')
    s.title = title; s.field = String(data?.field ?? s.field).trim().slice(0, 20) || '기타'
    s.period = String(data?.period ?? s.period ?? '').slice(0, 40); s.desc = String(data?.desc ?? s.desc ?? '').slice(0, 500)
    if (data?.status === 'open' || data?.status === 'closed') s.status = data.status
    if ('cover' in (data || {})) s.cover = data.cover ? cleanImages([data.cover], 1)[0] : ''
    if ('recruiting' in (data || {})) s.recruiting = !!data.recruiting
    if ('recruitNote' in (data || {})) s.recruitNote = oneLine(data.recruitNote, 200)
    if (s.status !== 'open') s.recruiting = false
    save(); return true
  },
  async studyDelete(id) {
    gate('admin'); const s = stFind(id); const d = load()
    const aIds = d.assignments.filter((a) => a.studyId === id).map((a) => a.id)
    d.studies = d.studies.filter((x) => x !== s); d.assignments = d.assignments.filter((a) => a.studyId !== id)
    d.submissions = d.submissions.filter((x) => !aIds.includes(x.assignmentId)); d.studyJoins = d.studyJoins.filter((j) => j.studyId !== id)
    d.comments = d.comments.filter((c) => !c.target.startsWith(`week:${id}:`)); save()
  },

  // ----- 스터디 멤버십: 멘토·운영진 = 멘티 초대 / 신청 수락 / 방출
  async studyMentorCandidates() { gate('admin'); const d = load(); return d.users.filter((u) => u.role === 'member' || u.role === 'admin').map((u) => ({ id: u.id, name: u.name, gen: u.gen })) },
  async studyCreate(data) {
    gate('admin'); await delay(250); const d = load()
    const title = String(data.title || '').trim(); if (title.length < 2 || title.length > 60) throw bad('스터디 이름은 2~60자입니다.')
    const gen = Number(data.gen); if (!Number.isInteger(gen) || gen < 1 || gen > 99) throw bad('기수는 1~99 입니다.')
    const mentor = d.users.find((u) => u.id === data.mentorId && (u.role === 'member' || u.role === 'admin')); if (!mentor) throw bad('멘토를 선택하세요.')
    const s = { id: uid(), title, field: String(data.field || '').trim().slice(0, 20) || '기타', gen, period: String(data.period || '').slice(0, 40), desc: String(data.desc || '').slice(0, 500), status: 'open', cover: data.cover ? cleanImages([data.cover], 1)[0] : '', recruiting: data.recruiting !== false, recruitNote: oneLine(data.recruitNote, 200), weeks: [], mentor: mentor.name, members: [{ userId: mentor.id, name: mentor.name, role: 'mentor', joinedAt: now() }] }
    d.studies.unshift(s); save(); return { id: s.id }
  },
  async studySetMentor(id, userId) {
    gate('admin'); const s = stFind(id); const d = load()
    const u = d.users.find((x) => x.id === userId && (x.role === 'member' || x.role === 'admin')); if (!u) throw bad('멘토로 지정할 수 없는 사용자입니다.')
    s.members.forEach((m) => { if (m.role === 'mentor') m.role = 'mentee' })
    const t = s.members.find((m) => m.userId === u.id)
    if (t) t.role = 'mentor'; else s.members.unshift({ userId: u.id, name: u.name, role: 'mentor', joinedAt: now() })
    s.mentor = u.name; save()
  },
  async studyApply(id, message) {
    gate('member', 'study'); await delay(200); const u = me(); const s = stFind(id); const d = load()
    need(!stHidden(s), '신입부원은 직접 신청할 수 없습니다. 멘토의 초대를 받거나 준회원이 된 뒤 신청하세요.')
    if (s.status !== 'open') throw bad('종료된 스터디에는 참여할 수 없습니다.', 409)
    if (stRoleOf(s, u.id)) throw bad('이미 참여 중인 스터디입니다.', 409)
    if (!s.recruiting) throw bad('지금은 모집 중이 아닌 스터디입니다.', 409)
    if (d.studyJoins.some((j) => j.studyId === id && j.userId === u.id && j.status === 'pending')) throw bad('이미 신청했거나 초대를 받은 상태입니다.', 409)
    d.studyJoins.unshift({ id: uid(), studyId: id, userId: u.id, name: u.name, type: 'application', message: String(message || '').trim().slice(0, 300), status: 'pending', createdAt: now() }); save(); return true
  },
  async studyJoins(id) { gate('member', 'study'); const s = stFind(id); stNeed(s, 'invite'); return load().studyJoins.filter((j) => j.studyId === id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) },
  async studyInvitable(id) {
    gate('member', 'study'); const s = stFind(id); stNeed(s, 'invite'); const d = load()
    return d.users.filter((u) => u.role === 'member' && !stRoleOf(s, u.id) && !d.studyJoins.some((j) => j.studyId === id && j.userId === u.id && j.status === 'pending')).map((u) => ({ id: u.id, name: u.name, gen: u.gen }))
  },
  async studyInvite(id, userId) {
    gate('member', 'study'); await delay(200); const s = stFind(id); stNeed(s, 'invite'); const d = load(); const me_ = me()
    if (s.status !== 'open') throw bad('종료된 스터디에는 초대할 수 없습니다.', 409)
    const u = d.users.find((x) => x.id === userId && x.role === 'member'); if (!u) throw bad('초대할 수 없는 사용자입니다.')
    if (stRoleOf(s, u.id)) throw bad('이미 참여 중인 부원입니다.', 409)
    if (d.studyJoins.some((j) => j.studyId === id && j.userId === u.id && j.status === 'pending')) throw bad('이미 초대했거나 신청이 와 있는 부원입니다.', 409)
    d.studyJoins.unshift({ id: uid(), studyId: id, userId: u.id, name: u.name, type: 'invite', invitedBy: me_.name, status: 'pending', createdAt: now() }); save(); return true
  },
  async studyCancelInvite(joinId) {
    gate('member', 'study'); const d = load(); const j = d.studyJoins.find((x) => x.id === joinId && x.type === 'invite'); if (!j) throw bad('초대를 찾을 수 없습니다.', 404)
    stNeed(stFind(j.studyId), 'invite'); if (j.status !== 'pending') throw bad('이미 처리된 초대입니다.', 409); j.status = 'cancelled'; save()
  },
  async studyDecide(joinId, status) {
    gate('member', 'study'); await delay(200); const d = load(); const j = d.studyJoins.find((x) => x.id === joinId && x.type === 'application'); if (!j) throw bad('신청을 찾을 수 없습니다.', 404)
    const s = stFind(j.studyId); stNeed(s, 'acceptApplicants')
    if (j.status !== 'pending') throw bad('이미 처리된 신청입니다.', 409)
    if (status === 'accepted') { if (s.status !== 'open') throw bad('종료된 스터디입니다.', 409); s.members.push({ userId: j.userId, name: j.name, role: 'mentee', joinedAt: now() }) }
    j.status = status === 'accepted' ? 'accepted' : 'rejected'; save()
  },
  async myStudyInvites() {
    gate('member', 'study'); const u = me(); const d = load()
    return d.studyJoins.filter((j) => j.userId === u.id && j.type === 'invite' && j.status === 'pending').map((j) => ({ ...j, studyTitle: d.studies.find((s) => s.id === j.studyId)?.title || '' }))
  },
  async studyRespond(joinId, accept) {
    gate('member', 'study'); await delay(150); const u = me(); const d = load(); const j = d.studyJoins.find((x) => x.id === joinId && x.type === 'invite')
    if (!j || j.userId !== u.id) throw bad('초대를 찾을 수 없습니다.', 404)
    if (j.status !== 'pending') throw bad('이미 처리된 초대입니다.', 409)
    const s = stFind(j.studyId)
    if (accept) { if (s.status !== 'open') throw bad('종료된 스터디입니다.', 409); if (!stRoleOf(s, u.id)) s.members.push({ userId: u.id, name: u.name, role: 'mentee', joinedAt: now() }) }
    j.status = accept ? 'accepted' : 'declined'; save()
  },
  async studyRemoveMember(id, key) {
    gate('member', 'study'); const s = stFind(id); stNeed(s, 'removeMember')
    const t = s.members.find((m) => skey(m) === key); if (!t) throw bad('멤버를 찾을 수 없습니다.', 404)
    if (t.role === 'mentor') throw bad('멘토는 방출할 수 없습니다. 멘토 변경은 운영진이 할 수 있어요.')
    s.members = s.members.filter((m) => m !== t); save()
  },
  async studyLeave(id) {
    gate('member', 'study'); const u = me(); const s = stFind(id); const t = s.members.find((m) => m.userId === u.id)
    if (!t) throw bad('참여 중이 아닙니다.', 409); if (t.role === 'mentor') throw bad('멘토는 탈퇴할 수 없습니다. 운영진에게 멘토 변경을 요청하세요.')
    s.members = s.members.filter((m) => m !== t); save()
  },
  async assignments(studyId) {
    gate('member', 'study')
    await delay()
    const d = load(); const m = me()
    { const st = d.studies.find((x) => x.id === studyId); if (st && stHidden(st)) throw bad('신입부원은 참여 중인 스터디만 볼 수 있습니다.', 403) }
    return d.assignments.filter((a) => a.studyId === studyId).map((a) => ({
      ...a,
      mine: d.submissions.find((s) => s.assignmentId === a.id && s.userId === m?.id) || null,
      submissions: m?.role === 'admin' ? d.submissions.filter((s) => s.assignmentId === a.id) : undefined,
    }))
  },
  async createAssignment(d) {
    need(me()?.role === 'admin'); const st = stFind(String(d?.studyId || ''))
    const title = oneLine(d.title, 80); if (title.length < 2) throw bad('과제 제목은 2~80자입니다.')
    const due = new Date(d.due); if (Number.isNaN(+due)) throw bad('마감일 형식이 올바르지 않습니다.')
    const week = Number(d.week); if (d.week !== undefined && d.week !== '' && (!Number.isInteger(week) || week < 1 || week > 52)) throw bad('주차는 1~52 사이의 정수입니다.')
    load().assignments.push({ id: uid(), studyId: st.id, title, desc: String(d.desc || '').slice(0, 2000), due: due.toISOString(), ...(Number.isInteger(week) ? { week } : {}) }); save()
  },
  // 제출: 그 스터디의 참여자(또는 운영진)만. 허용 필드(내용·링크·파일명)만 저장하고 점수·피드백·소유자는 클라이언트가 정할 수 없다.
  async submit(assignmentId, d) {
    gate('member', 'study'); await delay(400); const m = me(); need(m)
    const db_ = load(); const a = db_.assignments.find((x) => x.id === assignmentId); if (!a) throw bad('과제를 찾을 수 없습니다.', 404)
    const st = stFind(a.studyId); need(m.role === 'admin' || stRoleOf(st, m.id), '이 스터디 참여자만 제출할 수 있습니다.')
    if (new Date(a.due) < new Date()) { const e = new Error('마감된 과제입니다.'); e.status = 409; throw e }
    const text = String(d?.text || '').slice(0, 5000); const link = String(d?.link || '').trim(); if (link && !safeHttpUrl(link)) throw bad('링크는 http(s) 주소만 가능합니다.')
    const fileName = String(d?.fileName || '').trim().slice(0, 100); if (fileName && !UPLOAD_ALLOWED.includes(fileName.split('.').pop().toLowerCase())) throw bad('허용되지 않는 파일 형식입니다.')
    if (!text && !link && !fileName) throw bad('내용, 링크, 파일 중 하나는 있어야 합니다.')
    const f = { text, link: link ? safeHttpUrl(link) : '', fileName }
    const prev = db_.submissions.find((s) => s.assignmentId === assignmentId && s.userId === m.id)
    if (prev) { Object.assign(prev, f, { createdAt: now(), status: 'submitted' }); delete prev.score; delete prev.feedback } // 재제출하면 다시 검토를 받는다
    else db_.submissions.push({ ...f, id: uid(), assignmentId, userId: m.id, userName: m.name, createdAt: now(), status: 'submitted' })
    save()
  },
  async feedback(submissionId, { score, feedback } = {}) {
    need(me()?.role === 'admin'); const sub = load().submissions.find((s) => s.id === submissionId); if (!sub) throw bad('제출물을 찾을 수 없습니다.', 404)
    const sc = Number(score); if (!Number.isFinite(sc) || sc < 0 || sc > 100) throw bad('점수는 0~100 사이의 숫자입니다.')
    Object.assign(sub, { score: sc, feedback: String(feedback || '').slice(0, 2000), status: 'reviewed' }); save()
  },

  // wiki — 기수별 멤버 디렉터리. 열람은 누구나, 편집은 부원·운영진 (gate)
  // 원본(wiki.mjsec.kr 이전 데이터)은 정적 JSON 이고, 수정·신규·삭제분만 localStorage 에 덧씌운다.
  async wikiTree() {
    const base = await wikiBase(); const e = load().wikiEdits; const ov = e.gens || {}; const gone = e.gensDeleted || []
    const mem = (m) => ({ ...m, name: (e.pages[m.path]?.title) || m.name })
    const gens = base.generations.filter((g) => !gone.includes(g.id)).map((g) => ({ ...g, ...(ov[g.id] ? { label: ov[g.id].label, term: ov[g.id].term } : {}), members: g.members.filter((m) => !e.deleted.includes(m.path)).map(mem) }))
    for (const [id, info] of Object.entries(ov)) if (!gens.some((g) => g.id === id) && !gone.includes(id)) gens.push({ id, label: info.label, term: info.term, members: [] })
    for (const [path, p] of Object.entries(e.pages)) {
      if (base.pages[path] || !path.startsWith('members/') || e.deleted.includes(path)) continue
      const gid = path.split('/')[1]
      let g = gens.find((x) => x.id === gid)
      if (!g) { g = { id: gid, label: gid, term: '', members: [] }; gens.push(g) }
      if (!g.members.some((m) => m.path === path)) g.members.push({ name: p.title, path })
    }
    gens.sort((x, y) => (genNum(y.id) ?? -1) - (genNum(x.id) ?? -1)) // 최신 기수가 위
    return { intro: base.intro, hof: base.hof, generations: gens }
  },
  async wikiGet(path) {
    await delay(40)
    const base = await wikiBase(); const e = load().wikiEdits
    if (e.deleted.includes(path)) return null
    const p = e.pages[path] || base.pages[path]
    if (!p) return null
    const u = me(); const out = { path, ...p }
    if (u) { out.canEdit = await wikiCanEdit(u, path); const o = wikiOwner(path, p); if (o) out.ownerId = o } // 로그인한 사람에게만: 편집 가능 여부 + 문서 주인(계정 프로필 연결)
    return out
  },
  // 위키 홈 버튼용: 내가 위키를 편집할 수 있는지 / 본인 문서만인지 / 내 문서 경로
  async wikiMyAccess() {
    const u = me(); if (!u || !canAccess('member', u.role, u.grants, 'wikiEdit')) return { canEdit: false }
    if (!wikiOwnOnly(u)) return { canEdit: true, ownOnly: false }
    const own = await wikiLookup(u); return { canEdit: true, ownOnly: true, ownPath: own?.path || null }
  },
  // 사람 프로필 모달용 (로그인한 사람만): 계정 정보 + 위키 연결. 학번·아이디·연락처 등은 내려주지 않는다.
  async profileGet(userId) {
    if (!me()) throw bad('로그인이 필요합니다.', 401)
    const u = load().users.find((x) => x.id === userId && ['member', 'alumni', 'admin'].includes(x.role)); if (!u) throw bad('사용자를 찾을 수 없습니다.', 404)
    const w = await wikiLookup(u)
    return { id: u.id, name: u.name, gen: u.gen, role: u.role, post: u.post, presidentTerm: u.presidentTerm, terms: u.terms, joinedAt: u.joinedAt, gradeSet: u.gradeSet, photo: u.photo || null, dept: u.dept || '', bio: u.bio || '', github: u.github || '', links: u.links || [], activity: canAccess('member', me().role, me().grants, 'study') ? activityOf(load(), u.id) : null, wikiPath: w?.path || null, intro: w ? introOf(w.page.body) : '' }
  },
  async wikiSave({ path, title, body, isNew, images }) {
    gate('member', 'wikiEdit'); await delay(240)
    const bad = (msg) => { const x = new Error(msg); x.status = 400; throw x }
    const t = String(title || '').trim()
    if (!t) bad('제목(이름)을 입력하세요.')
    if (typeof body !== 'string') bad('본문은 문자열이어야 합니다.')
    if (body.length > 100000) bad('본문이 너무 깁니다.')
    if (isNew && (/[\\/?#<>]/.test(t) || t.length > 30)) bad('이름에는 / ? # < > 를 쓸 수 없고 30자 이내여야 합니다.')
    if (!/^members\/[0-9A-Za-z.\-]+\/[^/\\?#<>]+$/u.test(path)) bad('잘못된 문서 경로입니다.')
    const [, gid, last] = path.split('/')
    if (genNum(gid) === null) bad('잘못된 기수 폴더입니다.')
    if (isNew && last !== t) bad('문서 경로의 이름과 제목이 같아야 합니다.')
    const base = await wikiBase(); const e = load().wikiEdits; const m = me()
    if (isNew && !(await api.wikiTree()).generations.some((g) => g.id === gid)) need(isLeader(m), '아직 없는 기수입니다. 기수는 회장·부회장이 먼저 만들어야 합니다.')
    if (wikiOwnOnly(m)) { // 신입부원·졸업생: 본인 위키 문서만 (본인 문서가 없으면 본인 이름으로 한 개 만들 수 있음)
      const own = await wikiLookup(m)
      if (isNew) { need(!own, '이미 본인 위키 문서가 있습니다. 기존 문서를 편집하세요.'); need(t === m.name, '신입부원·졸업생은 본인 이름의 프로필만 만들 수 있습니다.') }
      else { need(own && own.path === path, '신입부원·졸업생은 본인 위키 문서만 편집할 수 있습니다.'); need(t === own.page.title || t === m.name, '문서 제목(이름)은 바꿀 수 없습니다.') }
    }
    const exists = !e.deleted.includes(path) && (e.pages[path] || base.pages[path])
    if (isNew && exists) { const x = new Error('이미 같은 이름의 문서가 있습니다.'); x.status = 409; throw x }
    if (!isNew && !exists) { const x = new Error('문서를 찾을 수 없습니다.'); x.status = 404; throw x }
    e.deleted = e.deleted.filter((x) => x !== path)
    const img = images === undefined ? (e.pages[path]?.images || []) : cleanImages(images) // 보내지 않으면 기존 사진 유지
    e.pages[path] = { title: t, body, ...(img.length ? { images: img } : {}), updatedBy: m.name, updatedAt: now() }
    if (isNew && wikiOwnOnly(m)) load().users.find((x) => x.id === m.id).wikiPath = path // 본인 문서로 연결
    save(); return { path }
  },
  // 위키 기수·학기 관리 (회장·부회장·창립자). 기수(num)는 0.5 단위: 5 → '5기', 4.5 → '4.5기'
  async wikiGenSave({ num, label, term }) {
    need(isLeader(me()), '위키 기수·학기는 회장·부회장·창립자만 수정할 수 있습니다.')
    const n = Number(num); if (!isGenNum(n)) throw bad('기수는 1~99 사이의 숫자(0.5 단위)입니다.')
    const lb = oneLine(label, 20) || `${n}기`, tm = oneLine(term, 40)
    const id = await ensureGen(n, tm); const e = load().wikiEdits
    e.gens[id] = { id, label: lb, term: tm || genTerm(n) }; save(); return id
  },
  async wikiGenDelete(id) {
    need(isLeader(me()), '위키 기수·학기는 회장·부회장·창립자만 수정할 수 있습니다.')
    const t = await api.wikiTree(); const g = t.generations.find((x) => x.id === id)
    if (!g) throw bad('기수를 찾을 수 없습니다.', 404)
    if (g.members.length) throw bad('멤버가 있는 기수는 삭제할 수 없습니다.', 409)
    const e = load().wikiEdits; e.gens = e.gens || {}; e.gensDeleted = e.gensDeleted || []
    delete e.gens[id]; if (!e.gensDeleted.includes(id)) e.gensDeleted.push(id); save()
  },
  async wikiDelete(path) { gate('admin'); const e = load().wikiEdits; delete e.pages[path]; if (!e.deleted.includes(path)) e.deleted.push(path); save() },

  // curriculum (운영진 편집) — 실제 백엔드에서는 멘토/운영진 권한 검사 필요
  async saveCurriculum(studyId, weeks) {
    await delay(300); need(me()?.role === 'admin')
    const st = load().studies.find((x) => x.id === studyId)
    const keep = new Set(weeks.map((w) => w.id))
    // 삭제된 주차의 댓글도 함께 정리
    load().comments = load().comments.filter((c) => !c.target.startsWith(`week:${studyId}:`) || keep.has(c.target.split(':')[2]))
    st.weeks = weeks.map(normWeek); save(); return st
  },

  // comments — target 예: notice:p1 / alumni:a1 / week:s1:w2
  async commentList(target) {
    if (String(target).length > 80) throw bad('잘못된 대상입니다.')
    gate('member', cmtFeature(target))
    { const wm = String(target).match(/^week:([^:]+):/); const st = wm && load().studies.find((x) => x.id === wm[1]); if (st && stHidden(st)) throw bad('신입부원은 참여 중인 스터디만 볼 수 있습니다.', 403) }
    await delay(80)
    return load().comments.filter((c) => c.target === target).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  },
  async commentCounts(prefix) {
    if (String(prefix).length > 80) throw bad('잘못된 대상입니다.')
    gate('member', cmtFeature(prefix))
    const out = {}
    load().comments.filter((c) => c.target.startsWith(prefix)).forEach((c) => { out[c.target] = (out[c.target] || 0) + 1 })
    return out
  },
  async commentAdd(target, body) {
    gate('member', cmtFeature(target))
    cmtTargetCheck(target)
    await delay(160); const m = me(); need(m, '로그인이 필요합니다.')
    const text = String(body || '').trim()
    if (!text) { const e = new Error('내용을 입력하세요.'); e.status = 400; throw e }
    if (text.length > 1000) { const e = new Error('댓글은 1000자 이내입니다.'); e.status = 400; throw e }
    const c = { id: uid(), target, userId: m.id, author: m.name, role: m.role, body: text, createdAt: now() }
    load().comments.push(c); save(); return c
  },
  async commentDelete(id) {
    const m = me(); const c = load().comments.find((x) => x.id === id)
    need(c && m && (m.role === 'admin' || c.userId === m.id || pjModeratesTarget(c.target, m.id)))
    db.comments = db.comments.filter((x) => x.id !== id); save()
  },

  // ===== projects — 생성·모집은 운영진 허가 불필요(부원 누구나). 역할: PM / PL / 팀원 =====
  async projectList({ q = '', status = '', recruiting = false } = {}) {
    gate('member', 'project'); await delay(); const d = load()
    let rows = d.projects.map((p) => pjView(p, d))
    if (q) rows = rows.filter((p) => (p.title + p.summary + p.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))
    if (status) rows = rows.filter((p) => p.status === status)
    if (recruiting) rows = rows.filter((p) => p.recruiting && p.status !== 'done')
    return rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async projectGet(id) { gate('member', 'project'); await delay(); return pjView(pjFind(id), load()) },
  async projectCreate(data) {
    gate('member', 'project'); await delay(300); const m = me(); const c = pjClean(data)
    const p = { id: uid(), ...c, createdAt: now(), members: [{ userId: m.id, name: m.name, role: 'PM', joinedAt: now() }] }
    load().projects.unshift(p); save(); return { id: p.id }
  },
  async projectUpdate(id, data) {
    gate('member', 'project'); await delay(200); const p = pjFind(id); pjNeed(p, 'editInfo')
    const c = pjClean({ ...p, ...data })
    if (c.maxMembers < p.members.length) throw bad('최대 인원은 현재 팀원 수보다 작을 수 없습니다.')
    // 모집 설정(모집 여부·찾는 포지션·최대 인원)은 PM 만 바꿀 수 있다. PL 은 그 밖의 정보만 수정 가능.
    if (!!({ ...p, ...data }).recruiting !== !!p.recruiting || JSON.stringify(c.lookingFor) !== JSON.stringify(p.lookingFor) || c.maxMembers !== p.maxMembers) pjNeed(p, 'manageRecruit')
    Object.assign(p, c); save(); return true
  },
  async projectDelete(id) {
    gate('member', 'project'); await delay(200); const p = pjFind(id); pjNeed(p, 'delete'); const d = load()
    const postIds = d.progress.filter((x) => x.projectId === id).map((x) => x.id)
    d.projects = d.projects.filter((x) => x.id !== id); d.progress = d.progress.filter((x) => x.projectId !== id); d.projectApps = d.projectApps.filter((a) => a.projectId !== id)
    d.comments = d.comments.filter((c) => c.target !== `project:${id}` && !postIds.some((pid) => c.target === `progress:${pid}`)); save()
  },
  async myApplications() { gate('member', 'project'); const u = me(); return load().projectApps.filter((a) => a.userId === u.id) },
  async projectApply(id, { position, message }) {
    gate('member', 'project'); await delay(250); const u = me(); const p = pjFind(id); const d = load()
    if (pjRoleOf(p, u.id)) throw bad('이미 참여 중인 프로젝트입니다.', 409)
    if (!p.recruiting || p.status === 'done') throw bad('현재 모집 중이 아닙니다.', 409)
    if (p.members.length >= p.maxMembers) throw bad('정원이 가득 찼습니다.', 409)
    if (d.projectApps.some((a) => a.projectId === id && a.userId === u.id && a.status === 'pending')) throw bad('이미 지원했습니다.', 409)
    const msg = String(message || '').trim(); if (!msg) throw bad('지원 메시지를 입력하세요.')
    d.projectApps.unshift({ id: uid(), projectId: id, userId: u.id, name: u.name, position: String(position || '').slice(0, 30), message: msg.slice(0, 500), status: 'pending', createdAt: now() }); save(); return true
  },
  async projectApplications(id) { gate('member', 'project'); const p = pjFind(id); pjNeed(p, 'manageApplicants'); return load().projectApps.filter((a) => a.projectId === id) },
  async projectDecide(appId, status) {
    gate('member', 'project'); await delay(200); const d = load(); const a = d.projectApps.find((x) => x.id === appId); if (!a) throw bad('지원서를 찾을 수 없습니다.', 404)
    const p = pjFind(a.projectId); pjNeed(p, 'manageApplicants')
    if (a.status !== 'pending') throw bad('이미 처리된 지원서입니다.', 409)
    if (status === 'accepted') { if (p.members.length >= p.maxMembers) throw bad('정원이 가득 찼습니다.', 409); p.members.push({ userId: a.userId, name: a.name, role: 'MEMBER', joinedAt: now() }) }
    a.status = status === 'accepted' ? 'accepted' : 'rejected'; save()
  },
  async projectSetRole(id, key, role) {
    gate('member', 'project'); const p = pjFind(id); pjNeed(p, 'setRoles')
    if (!['PM', 'PL', 'MEMBER'].includes(role)) throw bad('잘못된 역할입니다.')
    const t = p.members.find((m) => mkey(m) === key); if (!t) throw bad('팀원을 찾을 수 없습니다.', 404)
    if (role === 'PM') p.members.forEach((m) => { if (m.role === 'PM') m.role = 'PL' }) // PM 위임: 기존 PM 은 PL 로
    else if (t.role === 'PM') throw bad('PM 을 바꾸려면 다른 팀원을 PM 으로 지정하세요.')
    t.role = role; save()
  },
  async projectRemoveMember(id, key) {
    gate('member', 'project'); const p = pjFind(id); pjNeed(p, 'removeMember')
    const t = p.members.find((m) => mkey(m) === key); if (!t) throw bad('팀원을 찾을 수 없습니다.', 404)
    if (t.role === 'PM') throw bad('PM 은 내보낼 수 없습니다. 먼저 PM 을 위임하세요.')
    p.members = p.members.filter((m) => m !== t); save()
  },
  async projectLeave(id) {
    gate('member', 'project'); const u = me(); const p = pjFind(id); const t = p.members.find((m) => m.userId === u.id)
    if (!t) throw bad('참여 중이 아닙니다.', 409)
    if (t.role === 'PM') throw bad('PM 은 탈퇴할 수 없습니다. PM 을 위임하거나 프로젝트를 삭제하세요.')
    p.members = p.members.filter((m) => m !== t); save()
  },

  // 주차별 진행사항: 모든 부원이 열람·댓글, 작성은 참여자(PM/PL/팀원)만
  async progressList(projectId) {
    gate('member', 'project'); await delay(100); pjFind(projectId)
    return load().progress.filter((x) => x.projectId === projectId).sort((a, b) => b.week - a.week || +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async progressFeed({ week = 0 } = {}) {
    gate('member', 'project'); await delay(120); const d = load()
    return d.progress.filter((x) => !week || x.week === Number(week))
      .map((x) => { const pr = d.projects.find((p) => p.id === x.projectId); return { ...x, projectTitle: pr?.title || '(삭제된 프로젝트)', projectStatus: pr?.status || 'done' } })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async progressMatrix() {
    gate('member', 'project'); await delay(100); const d = load()
    const maxW = Math.min(16, Math.max(4, ...d.projects.map((p) => p.weeks)))
    const rows = [...d.projects].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)).map((p) => {
      const cells = {}
      d.progress.filter((x) => x.projectId === p.id).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)).forEach((x) => { cells[x.week] = { percent: x.percent, status: x.status, title: x.summary || x.title, d: (x.checklist || []).filter((c) => c.done).length, t: (x.checklist || []).length } })
      return { id: p.id, title: p.title, status: p.status, weeks: p.weeks, currentWeek: currentWeek(p), cells }
    })
    return { maxW, rows }
  },
  async progressSave({ id, projectId, week, title, summary, checklist, body, percent, status, images }) {
    gate('member', 'project'); await delay(250); const u = me(); const p = pjFind(projectId); const d = load(); const role = pjRoleOf(p, u.id)
    const w = Number(week); const pc = Number(percent); const t = String(title || '').trim(); const sm = String(summary || '').trim()
    if (!Number.isInteger(w) || w < 1 || w > 52) throw bad('주차는 1~52 사이의 정수입니다.')
    if (!(pc >= 0 && pc <= 100)) throw bad('진행률은 0~100 입니다.')
    if (!t || t.length > 80) throw bad('제목은 1~80자입니다.')
    if (sm.length > 200) throw bad('요약은 200자 이내입니다.')
    if (!PROGRESS_KEYS.includes(status)) throw bad('잘못된 상태입니다.')
    if (String(body || '').length > 20000) throw bad('본문이 너무 깁니다.')
    const list = (Array.isArray(checklist) ? checklist : []).map((c) => ({ id: String(c.id || uid()).slice(0, 40), text: String(c.text || '').trim().slice(0, 100), done: !!c.done })).filter((c) => c.text)
    if (list.length > 20) throw bad('체크리스트는 20개까지입니다.')
    const img = images === undefined ? undefined : cleanImages(images)
    if (id) {
      const x = d.progress.find((r) => r.id === id); if (!x || x.projectId !== projectId) throw bad('게시글을 찾을 수 없습니다.', 404)
      need(x.authorId === u.id || can('moderate', role, u.role))
      Object.assign(x, { week: w, title: t, summary: sm, checklist: list, body: body || '', percent: Math.round(pc), status, updatedAt: now(), ...(img ? { images: img } : {}) })
    } else {
      need(can('postProgress', role, u.role)) // 참여자만 작성 (운영진도 참여자가 아니면 불가)
      if (p.status === 'done') throw bad('종료된 프로젝트에는 새 보고서를 올릴 수 없습니다.', 409)
      d.progress.unshift({ id: uid(), projectId, week: w, title: t, summary: sm, checklist: list, body: body || '', images: img || [], percent: Math.round(pc), status, authorId: u.id, author: u.name, authorRole: role, createdAt: now() })
    }
    save(); return true
  },
  // 체크리스트 항목 체크/해제 — 프로젝트 참여자(PM/PL/팀원)만, 종료된 프로젝트는 잠금
  async progressToggle(postId, itemId) {
    gate('member', 'project'); const u = me(); const d = load(); const x = d.progress.find((r) => r.id === postId); if (!x) throw bad('게시글을 찾을 수 없습니다.', 404)
    const p = pjFind(x.projectId); need(can('postProgress', pjRoleOf(p, u.id), u.role))
    if (p.status === 'done') throw bad('종료된 프로젝트는 수정할 수 없습니다.', 409)
    const it = (x.checklist || []).find((c) => c.id === itemId); if (!it) throw bad('항목을 찾을 수 없습니다.', 404)
    it.done = !it.done; save(); return { ...it }
  },
  async progressGet(postId) {
    gate('member', 'project'); await delay(80); const d = load(); const x = d.progress.find((r) => r.id === postId); if (!x) throw bad('게시글을 찾을 수 없습니다.', 404)
    return { ...x, projectTitle: d.projects.find((p) => p.id === x.projectId)?.title || '' }
  },
  async progressDelete(id) {
    gate('member', 'project'); const u = me(); const d = load(); const x = d.progress.find((r) => r.id === id); if (!x) throw bad('게시글을 찾을 수 없습니다.', 404)
    const p = pjFind(x.projectId); need(x.authorId === u.id || can('moderate', pjRoleOf(p, u.id), u.role))
    d.progress = d.progress.filter((r) => r.id !== id); d.comments = d.comments.filter((c) => c.target !== `progress:${id}`); save()
  },

  // ===== wargame — 인스턴스 없음: 출제자가 링크/접속 정보를 직접 붙여 넣고, 참가자는 플래그만 제출 =====
  async wargameList() {
    gate('member', 'wargame'); await delay(); const d = load(); const u = me()
    return d.wargame.challenges.map((c) => wgPub(c, d, u)).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  },
  async wargameGet(id) {
    gate('member', 'wargame'); await delay(80); const d = load(); const c = wgFind(id)
    const solvers = d.wargame.solves.filter((s) => s.challengeId === id).map((s, i) => ({ name: s.name, userId: s.userId, at: s.at, order: i + 1 }))
    const u = me(); const recent = d.wargame.attempts.filter((a) => a.userId === u.id && a.challengeId === id && Date.now() - a.at < WG_RATE.windowMs).length
    return { ...wgPub(c, d, u), solvers, remaining: Math.max(0, WG_RATE.maxWrong - recent) }
  },
  async wargameCreate(data) {
    gate('member', 'wargame'); await delay(300); const u = me(); const d = load(); const c = wgClean(data)
    const flag = String(data.flag || '').trim(); if (flag.length < 4 || flag.length > 100) throw bad('플래그는 4~100자입니다.')
    const id = uid()
    d.wargame.challenges.unshift({ id, ...c, flagHash: await sha256Hex(`${id}:${flag}`), authorId: u.id, author: u.name, createdAt: now() }); save(); return { id }
  },
  async wargameUpdate(id, data) {
    gate('member', 'wargame'); await delay(250); const u = me(); const c0 = wgFind(id); need(c0.authorId === u.id || u.role === 'admin')
    const c = wgClean({ ...c0, ...data }); const flag = String(data.flag || '').trim()
    if (flag) { if (flag.length < 4 || flag.length > 100) throw bad('플래그는 4~100자입니다.'); c.flagHash = await sha256Hex(`${id}:${flag}`) } // 비워 두면 기존 플래그 유지
    Object.assign(c0, c); save(); return true
  },
  async wargameDelete(id) {
    gate('member', 'wargame'); const u = me(); const c = wgFind(id); need(c.authorId === u.id || u.role === 'admin'); const d = load()
    d.wargame.challenges = d.wargame.challenges.filter((x) => x.id !== id); d.wargame.solves = d.wargame.solves.filter((s) => s.challengeId !== id)
    d.wargame.attempts = d.wargame.attempts.filter((a) => a.challengeId !== id); d.comments = d.comments.filter((x) => x.target !== `wargame:${id}`); save()
  },
  async wargameSubmit(id, flag) {
    gate('member', 'wargame'); await delay(200); const u = me(); const d = load(); const c = wgFind(id)
    if (c.authorId === u.id) throw bad('출제자는 자신의 문제를 풀 수 없습니다.', 403)
    if (d.wargame.solves.some((s) => s.challengeId === id && s.userId === u.id)) return { correct: true, already: true, points: 0 }
    const t = Date.now(); d.wargame.attempts = d.wargame.attempts.filter((a) => t - a.at < 864e5)
    const wrong = d.wargame.attempts.filter((a) => a.userId === u.id && a.challengeId === id && t - a.at < WG_RATE.windowMs).length
    if (wrong >= WG_RATE.maxWrong) throw bad('오답이 너무 많습니다. 1분 뒤에 다시 시도해 주세요.', 429)
    const ok = (await sha256Hex(`${id}:${String(flag || '').trim()}`)) === c.flagHash
    if (!ok) { d.wargame.attempts.push({ userId: u.id, challengeId: id, at: t }); save(); return { correct: false, remaining: Math.max(0, WG_RATE.maxWrong - wrong - 1) } }
    d.wargame.solves.push({ id: uid(), challengeId: id, userId: u.id, name: u.name, points: c.points, at: now() }); save()
    return { correct: true, points: c.points, first: d.wargame.solves.filter((s) => s.challengeId === id).length === 1 }
  },
  async wargameScoreboard() {
    gate('member', 'wargame'); await delay(100); const d = load(); const by = {}
    d.wargame.solves.forEach((s) => { const r = (by[s.userId] ||= { userId: s.userId, name: s.name, points: 0, solves: 0, last: s.at }); r.points += s.points; r.solves += 1; if (new Date(s.at) > new Date(r.last)) r.last = s.at })
    return Object.values(by).sort((a, b) => b.points - a.points || new Date(a.last) - new Date(b.last)).map((r, i) => ({ ...r, rank: i + 1 }))
  },

  // misc
  async hof() { await delay(); return load().hof },
  async hofGet(id) { await delay(); return load().hof.find((h) => h.id === id) || null },
  // 동아리 활동 갤러리: 열람은 누구나, 올리기는 부원(운영진 포함), 삭제는 올린 본인 또는 운영진 이상.
  async galleryList() { await delay(80); return [...load().gallery].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) },
  async galleryAdd(data) {
    await delay(250); const m = me(); need(m && (m.role === 'member' || m.role === 'admin'), '활동 사진은 부원만 올릴 수 있습니다.')
    const d = load(); const recs = photoRecs(m, photoBatch(data, GALLERY_TOTAL, d.gallery.length)); d.gallery.unshift(...recs); save(); return { count: recs.length }
  },
  async galleryDelete(id) {
    const m = me(); need(m); const d = load(); const p = d.gallery.find((x) => x.id === id); if (!p) throw bad('사진을 찾을 수 없습니다.', 404)
    need(m.role === 'admin' || p.authorId === m.id, '내가 올린 사진만 지울 수 있습니다.'); d.gallery = d.gallery.filter((x) => x.id !== id); save()
  },
  // 스터디 활동 사진: 그 스터디의 멘토·멘티와 운영진이 올리고, 올린 본인·멘토·운영진이 지운다.
  async studyPhotoAdd(id, data) {
    gate('member', 'study'); await delay(250); const m = me(); const s = stFind(id)
    need(m.role === 'admin' || stRoleOf(s, m.id), '이 스터디 참여자만 사진을 올릴 수 있습니다.')
    const recs = photoRecs(m, photoBatch(data, STUDY_PHOTO_TOTAL, (s.photos || []).length)); s.photos = [...recs, ...(s.photos || [])]; save(); return { count: recs.length }
  },
  async studyPhotoDelete(id, photoId) {
    gate('member', 'study'); const m = me(); const s = stFind(id); const p = (s.photos || []).find((x) => x.id === photoId); if (!p) throw bad('사진을 찾을 수 없습니다.', 404)
    need(m.role === 'admin' || p.authorId === m.id || stRoleOf(s, m.id) === 'mentor', '내가 올린 사진만 지울 수 있습니다.'); s.photos = s.photos.filter((x) => x.id !== photoId); save()
  },
  async aboutGet() { await delay(60); return load().about },
  // 소개 수정: 회장·부회장·창립자만. 허용 필드만 저장하고 사진은 게시판과 같은 규칙으로 검증한다.
  async aboutSave(data) {
    await delay(200); const m = me(); need(isLeader(m), '소개는 회장·부회장·창립자만 수정할 수 있습니다.')
    const d = load(); Object.assign(d.about, aboutClean(data), { updatedBy: m.name, updatedAt: now() }); save(); return d.about
  },
  // 명예의 전당 등록·수정·삭제: 운영진 이상(운영진·부회장·회장·창립자). 허용된 필드만 저장하고 사진은 게시판과 같은 규칙으로 검증한다.
  async hofSave(data) {
    await delay(200); need(me()?.role === 'admin', '명예의 전당은 운영진 이상만 등록·수정할 수 있습니다.')
    const c = hofClean(data); const d = load()
    if (data.id) { const h = d.hof.find((x) => x.id === data.id); if (!h) throw bad('기록을 찾을 수 없습니다.', 404); Object.assign(h, c); save(); return { id: h.id } }
    const rec = { id: uid(), ...c, images: c.images || [] }; d.hof.unshift(rec); save(); return { id: rec.id }
  },
  async hofDelete(id) {
    need(me()?.role === 'admin', '명예의 전당은 운영진 이상만 삭제할 수 있습니다.')
    const d = load(); if (!d.hof.some((x) => x.id === id)) throw bad('기록을 찾을 수 없습니다.', 404)
    d.hof = d.hof.filter((x) => x.id !== id); save()
  },
  // ----- 입부 신청 (공개). 신청서 하나로 [LMS 계정 + 위키 프로필]을 함께 받는다.
  //   공고(round)가 '즉시 가입'이면 신청 즉시 계정이 활성화되고 해당 기수 위키에 프로필이 올라간다(자동 로그인).
  //   '심사 후 가입'이면 계정은 대기 상태로 만들어지고, 운영진이 합격 처리하면 활성화 + 위키 게시.
  async recruitInfo() {
    return { rounds: load().recruit.rounds.map((r) => ({ ...r, status: roundStatus(r) })).sort((x, y) => y.gen - x.gen || y.start.localeCompare(x.start)) }
  },
  async recruitApply(d) {
    await delay(500)
    if (d.website) return { honeypot: true } // honeypot
    const db_ = load()
    { // 같은 브라우저에서 짧은 시간에 반복 신청(봇) 차단: 1시간에 15건까지
      const t0 = Date.now(); const log = (db_.applyLog || []).filter((x) => t0 - x < 36e5)
      if (log.length >= APPLY_RATE) throw bad('짧은 시간에 너무 많은 신청이 접수되었습니다. 잠시 후 다시 시도해 주세요.', 429)
      db_.applyLog = log
    }
    const round = db_.recruit.rounds.find((r) => r.id === d.roundId)
    if (!round || roundStatus(round) !== 'open') throw bad('현재 모집 중인 공고가 아닙니다.')
    const username = String(d.username || '').trim().toLowerCase()
    const name = String(d.name || '').trim(), studentNo = String(d.studentNo || '').trim()
    const dept = oneLine(d.dept, 30), phone = oneLine(d.phone, 20), motive = String(d.motive || '').trim(), password = String(d.password || '')
    if (name.length < 2 || name.length > 20 || /[\\/?#<>]/.test(name)) throw bad('이름은 2~20자이며 / \\ ? # < > 는 쓸 수 없습니다.')
    if (!/^\d{8}$/.test(studentNo)) throw bad('학번은 숫자 8자리입니다.')
    if (!dept) throw bad('학과를 입력하세요.')
    if (!phone) throw bad('연락처를 입력하세요.')
    if (!motive || motive.length > 500) throw bad('지원 동기는 1~500자입니다.')
    if (!USERNAME_RE.test(username)) throw bad('LMS 아이디는 영문 소문자로 시작하는 4~20자(영문 소문자·숫자·_)입니다.')
    pwPolicy(password, username)
    const wiki = wikiClean(d.wiki)
    if (!d.consent || !d.wikiConsent) throw bad('개인정보 수집·이용과 위키 공개에 모두 동의해야 신청할 수 있습니다.')
    const live = db_.users.filter((u) => u.role !== 'rejected')
    if (live.some((u) => u.username === username)) throw bad('이미 사용 중인 아이디입니다.', 409)
    if (live.some((u) => u.studentNo === studentNo)) throw bad('이미 신청(가입)된 학번입니다.', 409)
    // 거절·취소됐던 같은 신청 정리(재신청 허용)
    db_.users = db_.users.filter((u) => u.role !== 'rejected' || (u.username !== username && u.studentNo !== studentNo))
    db_.recruit.applications = db_.recruit.applications.filter((x) => !(x.studentNo === studentNo && ['fail', 'cancelled'].includes(x.status)))
    const instant = round.instant !== false
    const user = { id: uid(), username, pwHash: await hashPw(password), name, role: instant ? 'member' : 'pending', gen: round.gen, studentNo, dept, requestedAt: now(), joinedAt: now(), photo: null }
    const app = { id: uid(), roundId: round.id, gen: round.gen, userId: user.id, username, name, studentNo, dept, phone, motive, wiki, status: instant ? 'joined' : 'received', createdAt: now() }
    if (instant) { app.wikiPath = await wikiPublish(app); user.wikiPath = app.wikiPath } // 실패하면 아무것도 저장하지 않는다
    db_.users.push(user); db_.recruit.applications.unshift(app); db_.applyLog = [...(db_.applyLog || []), Date.now()]; save() // 성공한 신청만 속도 제한에 센다
    if (instant) { const s = strip(user); session.set(s); return { joined: true, user: s, wikiPath: app.wikiPath, gen: round.gen } }
    return { joined: false, gen: round.gen }
  },
  // ----- 모집 공고 관리 (회장·부회장·창립자): 기수 설정 + 입부 문구(Markdown) + 모집 기간 + 즉시 가입/심사 후 가입
  async recruitRoundList() {
    need(me()?.role === 'admin'); const d = load()
    return d.recruit.rounds.map((r) => { const apps = d.recruit.applications.filter((a) => a.roundId === r.id); return { ...r, status: roundStatus(r), count: apps.length, pending: apps.filter((a) => a.status === 'received').length } }).sort((x, y) => y.gen - x.gen || y.start.localeCompare(x.start))
  },
  async recruitRoundSave(data) {
    await delay(200); need(isLeader(me()), '모집 공고는 회장·부회장·창립자만 관리할 수 있습니다.')
    const gen = Number(data.gen); if (!isGenNum(gen)) throw bad('기수는 1~99 사이의 숫자(0.5 단위)입니다. 예: 5, 4.5')
    const title = String(data.title || '').trim(); if (title.length < 2 || title.length > 60) throw bad('공고 제목은 2~60자입니다.')
    const desc = String(data.desc || ''); if (desc.length > 5000) throw bad('입부 문구는 5000자 이내입니다.')
    if (!validDate(data.start) || !validDate(data.end)) throw bad('모집 기간(시작·종료일)을 입력하세요.')
    if (data.end < data.start) throw bad('종료일은 시작일 이후여야 합니다.')
    const d = load(); let r
    if (data.id) { r = d.recruit.rounds.find((x) => x.id === data.id); if (!r) throw bad('공고를 찾을 수 없습니다.', 404) } else { r = { id: uid(), createdAt: now() }; d.recruit.rounds.push(r) }
    if (data.id && r.gen !== gen && d.recruit.applications.some((a) => a.roundId === r.id)) throw bad('신청이 있는 공고의 기수는 바꿀 수 없습니다.', 409)
    Object.assign(r, { gen, title, desc, start: data.start, end: data.end, closed: !!data.closed, instant: data.instant !== false })
    await ensureGen(gen) // 위키에 해당 기수 항목이 없으면 만든다
    save(); return { ...r, status: roundStatus(r) }
  },
  async recruitRoundDelete(id) {
    need(isLeader(me()), '모집 공고는 회장·부회장·창립자만 관리할 수 있습니다.')
    const d = load(); if (d.recruit.applications.some((a) => a.roundId === id)) throw bad('신청이 있는 공고는 삭제할 수 없습니다. 마감 처리하세요.', 409)
    d.recruit.rounds = d.recruit.rounds.filter((r) => r.id !== id); save()
  },
  // ----- 신청 심사 (운영진 이상)
  async applications() { need(me()?.role === 'admin'); return load().recruit.applications.map((a) => ({ ...a })) },
  // pass: 심사 후 가입 공고의 합격 처리(계정 활성화 + 위키 게시) / fail: 불합격 / cancel: 이미 가입된 계정 취소(로그인 차단 + 위키 문서 내림)
  async setApplication(id, status) {
    need(me()?.role === 'admin')
    if (!['pass', 'fail', 'cancel'].includes(status)) throw bad('잘못된 처리입니다.')
    const d = load(); const a = d.recruit.applications.find((x) => x.id === id); if (!a) throw bad('신청을 찾을 수 없습니다.', 404)
    const u = a.userId ? d.users.find((x) => x.id === a.userId) : null
    if (status === 'cancel') {
      if (!['joined', 'pass'].includes(a.status)) throw bad('가입된 신청만 취소할 수 있습니다.', 409)
      if (u && rankOf(u) > 0) throw bad('운영진 이상의 계정은 취소할 수 없습니다.', 403)
      if (u) u.role = 'rejected'
      if (a.wikiPath) { const e = d.wikiEdits; delete e.pages[a.wikiPath]; if (!e.deleted.includes(a.wikiPath)) e.deleted.push(a.wikiPath); a.wikiPath = null }
      a.status = 'cancelled'; a.decidedAt = now(); save(); return {}
    }
    if (a.status !== 'received') throw bad('이미 처리된 신청입니다.', 409)
    if (status === 'fail') { if (u && u.role === 'pending') u.role = 'rejected'; a.status = 'fail'; a.decidedAt = now(); save(); return {} }
    if (!u || u.role !== 'pending') throw bad('계정 상태가 올바르지 않습니다.', 409)
    a.wikiPath = await wikiPublish(a)
    u.wikiPath = a.wikiPath; u.role = 'member'; u.joinedAt = now(); u.gen = a.gen; u.dept = a.dept
    a.status = 'pass'; a.decidedAt = now(); save(); return { wikiPath: a.wikiPath, gen: a.gen }
  },
  async users() { need(me()?.role === 'admin'); return load().users.filter((u) => ['member', 'alumni', 'admin'].includes(u.role)).map(strip) },
  // 등급 부여 (운영진 이상). 계급 규칙은 assignGrade 참고:
  //   창립자·회장 → 부회장·운영진·정회원·준회원·신입부원·졸업생 / 부회장 → 운영진 이하 / 운영진 → 정회원·준회원·신입부원·졸업생
  async setGrade(id, key) {
    if (key === 'member') throw bad('잘못된 등급입니다.')
    assignGrade(me(), id, key)
  },
  // (호환) 큰 분류로 변경. 'member' 는 가입 학기 기준 자동 등급.
  async setRole(id, role) {
    if (!['member', 'alumni', 'admin'].includes(role)) throw bad('잘못된 등급입니다.')
    assignGrade(me(), id, role)
  },
  // 부회장 임명/해임 (회장·창립자). id=null 이면 해임(운영진으로 남음). 부회장은 한 명.
  async appointVice(id) {
    const a = me(); need(isTop(a), '부회장 임명은 회장·창립자만 할 수 있습니다.')
    if (id === null) { load().users.forEach((u) => { if (u.post === 'vice') delete u.post }); save(); return true }
    assignGrade(a, id, 'vice'); return true
  },
  // 회장 권한 위임(회장) / 회장 지정·교체(창립자). 새 회장이 모든 권한을 갖고, 기존 회장은 'N기 회장' 직함만 남은 채 부원/졸업생이 된다.
  async transferPresidency(id, { term, formerRole } = {}) {
    await delay(300); const a = me(); need(isTop(a), '회장·창립자만 위임/지정할 수 있습니다.')
    const d = load()
    const t = d.users.find((x) => x.id === id); if (!t || !['member', 'alumni', 'admin'].includes(t.role)) throw bad('위임할 사용자를 찾을 수 없습니다.', 404)
    if (t.id === a.id) throw bad('다른 계정에게만 위임할 수 있습니다.')
    if (rankOf(t) >= 3) throw bad(t.post === 'founder' ? '창립자 계정은 회장으로 지정할 수 없습니다.' : '이미 회장입니다.')
    const cur = d.users.find((x) => x.post === 'president') // 현재 회장 (창립자가 지정할 때는 내가 아닐 수 있고, 공석일 수도 있음)
    const n = Number(term === undefined || term === '' ? ((cur?.presidentTerm) || 0) + 1 : term)
    if (!Number.isInteger(n) || n < 1 || n > 99) throw bad('기수는 1~99 사이의 숫자입니다.')
    if (cur && !['member', 'alumni'].includes(formerRole)) throw bad('기존 회장의 신분(부원/졸업생)을 선택하세요.')
    // 새 회장
    t.role = 'admin'; t.post = 'president'; t.presidentTerm = n; t.terms = [...(t.terms || []), { post: 'president', term: n }]; delete t.grants
    // 기존 회장: 권한 전부 이양, 명예 직함(terms)만 남김
    if (cur) {
      cur.terms = cur.terms?.length ? cur.terms : [{ post: 'president', term: cur.presidentTerm || n - 1 }]
      delete cur.post; delete cur.presidentTerm
      cur.role = formerRole
      if (formerRole === 'alumni') cur.grants = [...ALUMNI_DEFAULT_GRANTS]; else delete cur.grants
    }
    save(); return true
  },
  // 첫 실행 설정: 사용자가 한 명도 없을 때만 창립자 계정을 만든다(운영 빌드는 데모 계정 없이 시작).
  async needsSetup() { return load().users.length === 0 },
  async setupFounder(d) {
    await delay(300); const db_ = load(); if (db_.users.length) throw bad('이미 설정이 끝났습니다.', 409)
    const username = String(d?.username || '').trim().toLowerCase(); if (!USERNAME_RE.test(username)) throw bad('아이디는 영문 소문자로 시작하는 4~20자(영문 소문자·숫자·_)입니다.')
    const name = String(d?.name || '').trim(); if (name.length < 2 || name.length > 20 || /[\\/?#<>]/.test(name)) throw bad('이름은 2~20자입니다.')
    const studentNo = String(d?.studentNo || '').trim(); if (!/^\d{8}$/.test(studentNo)) throw bad('학번은 숫자 8자리입니다.')
    pwPolicy(String(d?.password || ''), username)
    const u = { id: uid(), username, pwHash: await hashPw(String(d.password)), name, role: 'admin', post: 'founder', gen: 1, studentNo, joinedAt: now(), photo: null }
    db_.users.push(u); save(); const s = strip(u); session.set(s); return s
  },
  // 비밀번호 초기화(분실 대응): 자기보다 낮은 계급만. 임시 비밀번호는 이 응답에서 한 번만 보이고, 그 계정은 로그인 후 비밀번호를 바꿔야 다른 기능을 쓸 수 있다.
  async resetPassword(id) {
    await delay(300); const a = me(); need(a?.role === 'admin', '비밀번호 초기화는 운영진 이상만 할 수 있습니다.')
    const d = load(); const u = d.users.find((x) => x.id === id && ['member', 'alumni', 'admin'].includes(x.role)); if (!u) throw bad('사용자를 찾을 수 없습니다.', 404)
    if (u.id === a.id) throw bad('자신의 비밀번호는 [내 정보]에서 변경하세요.')
    need(rankOf(u) < rankOf(a), '자신보다 같거나 높은 계급의 비밀번호는 초기화할 수 없습니다.')
    const al = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ', dg = '23456789'; const rnd = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n
    const temp = Array.from({ length: 10 }, () => al[rnd(al.length)]).join('') + Array.from({ length: 3 }, () => dg[rnd(dg.length)]).join('')
    u.pwHash = await hashPw(temp); delete u.password; u.mustChangePw = true; if (d.loginFails) delete d.loginFails[u.username]; save(); return { temp, name: u.name }
  },
  // 회원 탈퇴(개인정보 파기): 본인 확인 후 개인정보를 지우고 계정을 '탈퇴한 회원'으로 익명화한다. 글·기록은 남기되 작성자 표시만 익명으로 바꾼다. 창립자·회장은 권한을 넘긴 뒤에만 가능.
  async withdrawMe(password) {
    await delay(300); const m = me(); need(m, '로그인이 필요합니다.')
    const d = load(); const u = d.users.find((x) => x.id === m.id)
    if (!(await checkPw(u, String(password || '')))) throw bad('비밀번호가 올바르지 않습니다.', 403)
    if (u.post === 'founder' || u.post === 'president') throw bad('창립자·회장은 권한을 다른 계정에 넘긴 뒤 탈퇴할 수 있습니다.', 409)
    const ANON = '탈퇴한 회원'
    if (u.wikiPath) { const e = d.wikiEdits; delete e.pages[u.wikiPath]; if (!e.deleted.includes(u.wikiPath)) e.deleted.push(u.wikiPath) }
    for (const col of ['notice', 'free', 'alumni', 'library', 'gallery', 'progress']) (d[col] || []).forEach((r) => { if (r.authorId === u.id) r.author = ANON })
    d.comments.forEach((c) => { if (c.userId === u.id) c.author = ANON }); d.submissions.forEach((x) => { if (x.userId === u.id) x.userName = ANON })
    d.studies.forEach((s) => { const mt = s.members.find((x) => x.userId === u.id && x.role === 'mentor'); s.members = s.members.filter((x) => x.userId !== u.id); if (mt) s.mentor = '(공석)'; (s.photos || []).forEach((p) => { if (p.authorId === u.id) p.author = ANON }) })
    d.gallery.forEach((p) => { if (p.authorId === u.id) p.author = ANON })
    d.projects.forEach((p) => { p.members = p.members.filter((x) => x.userId !== u.id) }); d.projectApps = d.projectApps.filter((x) => x.userId !== u.id)
    d.studyJoins = d.studyJoins.filter((x) => x.userId !== u.id); d.wargame.solves.forEach((x) => { if (x.userId === u.id) x.name = ANON }); d.wargame.challenges.forEach((c) => { if (c.authorId === u.id) c.author = ANON })
    d.recruit.applications.forEach((x) => { if (x.userId === u.id) { x.name = ANON; x.username = ''; x.studentNo = ''; x.phone = ''; x.motive = ''; x.dept = ''; x.wiki = {}; x.status = x.status === 'joined' ? 'cancelled' : x.status } })
    for (const k of Object.keys(u)) if (!['id', 'joinedAt', 'gen'].includes(k)) delete u[k]
    Object.assign(u, { role: 'withdrawn', name: ANON, username: `withdrawn_${u.id}`, withdrawnAt: now() })
    save(); session.clear(); return true
  },
  // 창립자 권한 이전(창립자 계정이 졸업하거나 탈취될 때를 대비): 대상이 창립자가 되고 나는 운영진이 된다.
  async transferFounder(id) {
    await delay(300); const a = me(); need(a?.post === 'founder', '창립자만 창립자 권한을 넘길 수 있습니다.')
    const d = load(); const t = d.users.find((x) => x.id === id && ['member', 'alumni', 'admin'].includes(x.role)); if (!t) throw bad('사용자를 찾을 수 없습니다.', 404)
    if (t.id === a.id) throw bad('다른 계정에게만 넘길 수 있습니다.'); if (t.post === 'president') throw bad('회장은 창립자가 될 수 없습니다. 먼저 회장직을 위임하세요.')
    const me_ = d.users.find((x) => x.id === a.id); delete me_.post; me_.role = 'admin'
    if (t.post === 'vice') { /* 부회장 → 창립자: 부회장석은 비게 된다 */ }
    t.role = 'admin'; t.post = 'founder'; delete t.grants; save(); const s = me(); if (s) session.set(s); return true
  },
  // 추방(제명): 운영진 이상은 부원·졸업생을, 회장·부회장은 운영진까지. 계급 규칙은 등급 부여와 같다(자기보다 낮은 계급만).
  //  → 운영진 = 계급 0(부원·졸업생), 부회장 = 계급 ≤1(운영진까지), 회장·창립자 = 계급 ≤2(부회장까지). 창립자·회장 본인과 자기 자신은 불가.
  //  계정은 삭제하지 않고 role='expelled' 로 막는다: 로그인 불가·세션 즉시 무효·스터디/프로젝트 참여 해제. 글·기록은 보존(사유·처리자 기록).
  async expelUser(id, reason) {
    await delay(250); const a = me(); need(a?.role === 'admin', '추방은 운영진 이상만 할 수 있습니다.')
    const d = load(); const u = d.users.find((x) => x.id === id && ['member', 'alumni', 'admin'].includes(x.role)); if (!u) throw bad('추방할 수 있는 계정을 찾을 수 없습니다.', 404)
    if (u.id === a.id) throw bad('자기 자신은 추방할 수 없습니다.')
    need(rankOf(u) < rankOf(a), u.post === 'founder' ? '창립자는 추방할 수 없습니다.' : u.post === 'president' ? '회장은 추방할 수 없습니다. 회장 권한 위임 후 처리하세요.' : '자신보다 같거나 높은 계급의 계정은 추방할 수 없습니다.')
    const why = oneLine(reason, 200); if (why.length < 2) throw bad('추방 사유를 2자 이상 입력하세요.')
    u.prevRole = u.role; u.prevPost = u.post || null; u.role = 'expelled'; delete u.post; delete u.presidentTerm; delete u.grants
    u.expelledAt = now(); u.expelledBy = a.name; u.expelReason = why
    d.studies.forEach((s) => { const mt = s.members.find((m) => m.userId === id && m.role === 'mentor'); s.members = s.members.filter((m) => m.userId !== id); if (mt) s.mentor = '(공석)' })
    d.studyJoins.forEach((j) => { if (j.userId === id && j.status === 'pending') j.status = 'cancelled' })
    d.projects.forEach((p) => { p.members = p.members.filter((m) => m.userId !== id) })
    d.projectApps.forEach((x) => { if (x.userId === id && x.status === 'pending') x.status = 'cancelled' })
    save(); return true
  },
  async expelledList() { need(me()?.role === 'admin'); return load().users.filter((u) => u.role === 'expelled').map(strip) },
  // 추방 취소(복권): 회장·부회장·창립자. 정회원 계열 부원(member)으로 되돌린다(직책은 복구되지 않음).
  async reinstateUser(id) {
    need(isLeader(me()), '추방 취소는 회장·부회장·창립자만 할 수 있습니다.')
    const u = load().users.find((x) => x.id === id && x.role === 'expelled'); if (!u) throw bad('추방된 계정을 찾을 수 없습니다.', 404)
    u.role = u.prevRole === 'alumni' ? 'alumni' : 'member'; if (u.role === 'alumni') u.grants = [...ALUMNI_DEFAULT_GRANTS]
    delete u.expelledAt; delete u.expelledBy; delete u.expelReason; delete u.prevRole; delete u.prevPost; save(); return true
  },
  // 졸업생이 쓸 수 있는 기능을 운영진이 개별 지정
  async setGrants(id, grants) {
    need(me()?.role === 'admin')
    const u = load().users.find((x) => x.id === id); if (!u) throw bad('사용자를 찾을 수 없습니다.', 404)
    if (u.role !== 'alumni') throw bad('졸업생 계정에만 권한을 부여할 수 있습니다.')
    u.grants = cleanGrants(grants); save()
  },
  async pendingAlumni() { need(me()?.role === 'admin'); return load().alumni.filter((a) => a.status === 'pending') },
}
