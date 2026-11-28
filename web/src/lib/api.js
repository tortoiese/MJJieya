// 로컬 개발용 API 계층. 현재는 localStorage 기반 mock 이며, 함수 시그니처는
// 이후 Spring 백엔드(/api/v1) 호출로 1:1 교체할 수 있게 유지한다.
// ※ mock 의 권한 검사는 UX 용이다. 실제 보안은 백엔드 검증이 담당해야 한다(프롬프트 §3).

import { canAccess } from '../config/nav.js'
import { PROGRESS_STATUS, can, currentWeek } from '../config/project.js'
import { canStudy } from '../config/study.js'
import { ALUMNI_DEFAULT_GRANTS, cleanGrants, genOf, isLeader, isTop } from '../config/grade.js'
import { WG_CATEGORIES, WG_DIFFICULTY, WG_MAX_FILES, WG_MAX_LINKS, WG_POINTS, WG_RATE } from '../config/wargame.js'
import { ALLOWED as UPLOAD_ALLOWED, MAX as UPLOAD_MAX, safeHttpUrl } from './upload.js'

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

let db
function load() {
  if (db) return db
  try {
    const raw = localStorage.getItem(LS)
    db = raw ? JSON.parse(raw) : seed()
  } catch {
    db = seed()
  }
  if (!db.comments) db.comments = seedComments()
  for (const u of EXTRA_USERS) if (!db.users.some((x) => x.id === u.id)) db.users.push(u)
  // 가입 학기(등급 산정용) 마이그레이션: 데모 계정은 학기별 등급이 골고루 보이도록 고정, 그 외는 오늘로
  db.users.forEach((u) => { if (!u.joinedAt) u.joinedAt = SEED_JOINED[u.id] || now() })
  db.users.forEach((u) => { if (u.role === 'alumni' && !Array.isArray(u.grants)) u.grants = [...ALUMNI_DEFAULT_GRANTS] })
  db.users.forEach((u) => { if (u.post === 'president' && !u.terms) u.terms = [{ post: 'president', term: u.presidentTerm || 1 }] })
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
const SEED_JOINED = { u1: '2023-03-02T00:00:00.000Z', u2: '2025-03-04T00:00:00.000Z', u3: '2020-03-02T00:00:00.000Z', u4: '2026-03-05T00:00:00.000Z', u5: '2026-09-03T00:00:00.000Z', u6: '2022-03-02T00:00:00.000Z', u7: '2024-03-04T00:00:00.000Z' }
const EXTRA_USERS = [
  { id: 'u4', username: 'member2', password: 'member1234', name: '정하늘', role: 'member', gen: 9, studentNo: '60221111' },
  { id: 'u6', username: 'president', password: 'president1234', name: '한회장', role: 'admin', post: 'president', presidentTerm: 10, terms: [{ post: 'president', term: 10 }], gen: 8, studentNo: '60200001' },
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
  try { localStorage.setItem(LS, JSON.stringify(db)) } catch { /* private mode */ }
}
const strip = ({ password, pwHash, ...u }) => u // 비밀번호(해시 포함)는 어떤 응답/세션에도 싣지 않는다

// 프로필 사진: 클라이언트에서 줄인 data URL(jpeg/png/webp)만 허용 (임의 URL·SVG 차단)
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/
const PHOTO_MAX = 150000 // 문자 수 (약 110KB)
const USERNAME_RE = /^[a-z][a-z0-9_]{3,19}$/
const GITHUB_USER_RE = /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/
function pwPolicy(pw, username) {
  if (pw.length < 8 || pw.length > 64 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw bad('비밀번호는 영문과 숫자를 포함한 8자 이상입니다.')
  if (pw === username) throw bad('아이디와 다른 비밀번호를 사용하세요.')
}
async function checkPw(u, pw) { return u.pwHash ? (await sha256Hex(`${u.username}:${pw}`)) === u.pwHash : u.password === pw }
// 다른 화면(댓글·팀원 목록 등)에서 사용자 사진을 동기적으로 조회 (mock 전용)
export const photoOf = (userId) => (userId ? load().users.find((u) => u.id === userId)?.photo || null : null)

// ----- session
const SESSION = 'mjsec.session.v1'
export const session = {
  get() { try { return JSON.parse(localStorage.getItem(SESSION)) } catch { return null } },
  set(u) { try { localStorage.setItem(SESSION, JSON.stringify(u)) } catch { /* noop */ } },
  clear() { try { localStorage.removeItem(SESSION) } catch { /* noop */ } },
}
// 세션에는 사용자 id 만 믿고, 역할·권한(grants)은 항상 저장소의 최신값을 쓴다(운영진이 바꾸면 즉시 반영)
const me = () => { const s = session.get(); if (!s) return null; const u = load().users.find((x) => x.id === s.id); return u ? strip(u) : null }
function need(cond, msg = '권한이 없습니다.') { if (!cond) { const e = new Error(msg); e.status = 403; throw e } }
// 서버측 권한 검사의 모사. LMS 데이터는 member(현역 부원)·admin 만 접근 가능.
function gate(access, feature) {
  const m = me()
  if (!canAccess(access, m?.role || 'guest', m?.grants, feature)) { const e = new Error(m ? '접근 권한이 없습니다.' : '로그인이 필요합니다.'); e.status = m ? 403 : 401; throw e }
}

// ===== projects (PM / PL / 팀원) ==========================================
const cmtFeature = (t) => ({ notice: 'notice', alumni: 'alumni', week: 'study', project: 'project', progress: 'project', wargame: 'wargame' })[String(t).split(':')[0]]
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

export const api = {
  async login(username, password) {
    await delay(300)
    const cand = load().users.find((x) => x.username === String(username || '').trim())
    const ok = cand && (await checkPw(cand, password))
    const u = ok ? cand : null
    if (u && u.role === 'pending') throw bad('가입 승인 대기 중입니다. 운영진이 승인하면 로그인할 수 있습니다.', 403)
    if (u && u.role === 'rejected') throw bad('가입이 승인되지 않았습니다. 운영진에게 문의하거나 다시 신청해 주세요.', 403)
    if (!u) { const e = new Error('아이디 또는 비밀번호가 올바르지 않습니다.'); e.status = 401; throw e }
    const s = strip(u); session.set(s); return s
  },
  async logout() { session.clear() },
  // 회원가입 신청: 바로 가입되지 않고 '승인 대기'로 접수된다. 운영진이 승인해야 로그인할 수 있다.
  // 승인되면 부원이 되고(승인 학기 = 신입부원 → 준회원 → 정회원, config/grade.js), 거절된 신청은 같은 정보로 다시 신청할 수 있다.
  // 졸업생·운영진은 가입으로 만들 수 없다.
  async signup(d) {
    await delay(400)
    if (d.website) throw bad('가입할 수 없습니다.') // honeypot
    const username = String(d.username || '').trim().toLowerCase()
    const name = String(d.name || '').trim()
    const studentNo = String(d.studentNo || '').trim()
    const password = String(d.password || '')
    if (!USERNAME_RE.test(username)) throw bad('아이디는 영문 소문자로 시작하는 4~20자(영문 소문자·숫자·_)입니다.')
    if (name.length < 2 || name.length > 20) throw bad('이름은 2~20자입니다.')
    if (!/^\d{8}$/.test(studentNo)) throw bad('학번은 숫자 8자리입니다.')
    pwPolicy(password, username)
    if (!d.consent) throw bad('개인정보 수집·이용에 동의해야 가입할 수 있습니다.')
    const db_ = load()
    const live = db_.users.filter((u) => u.role !== 'rejected')
    if (live.some((u) => u.username === username)) throw bad('이미 사용 중인 아이디입니다.', 409)
    if (live.some((u) => u.studentNo === studentNo)) throw bad('이미 가입(신청)된 학번입니다.', 409)
    db_.users = db_.users.filter((u) => u.role !== 'rejected' || (u.username !== username && u.studentNo !== studentNo)) // 거절됐던 같은 신청 정리
    db_.users.push({ id: uid(), username, pwHash: await sha256Hex(`${username}:${password}`), name, role: 'pending', gen: 0, studentNo, requestedAt: now(), joinedAt: now(), photo: null })
    save()
    return { pending: true }
  },
  // 가입 승인 (운영진). 승인 시점이 가입 학기가 된다.
  async pendingSignups() { need(me()?.role === 'admin'); return load().users.filter((u) => u.role === 'pending').map(({ id, name, studentNo, username, requestedAt }) => ({ id, name, studentNo, username, requestedAt })).sort((x, y) => +new Date(x.requestedAt) - +new Date(y.requestedAt)) },
  async signupDecide(id, approve) {
    need(me()?.role === 'admin')
    const u = load().users.find((x) => x.id === id); if (!u) throw bad('신청을 찾을 수 없습니다.', 404)
    if (u.role !== 'pending') throw bad('이미 처리된 신청입니다.', 409)
    if (approve) { u.role = 'member'; u.joinedAt = now(); u.gen = genOf() } else u.role = 'rejected'
    u.decidedAt = now(); save(); return true
  },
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
    Object.assign(load().users.find((u) => u.id === m.id), patch); save()
    const s = me(); session.set(s); return s
  },
  async changePassword({ current, next }) {
    await delay(300); const m = me(); need(m, '로그인이 필요합니다.')
    const u = load().users.find((x) => x.id === m.id)
    if (!(await checkPw(u, String(current || '')))) throw bad('현재 비밀번호가 올바르지 않습니다.', 403)
    pwPolicy(String(next || ''), u.username)
    if (await checkPw(u, String(next))) throw bad('현재와 다른 비밀번호를 사용하세요.')
    u.pwHash = await sha256Hex(`${u.username}:${next}`); delete u.password; save(); return true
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
    gate('member', board)
    await delay()
    let rows = [...load()[board]]
    const m = me()
    if (board === 'alumni') rows = rows.filter((r) => r.status === 'approved' || m?.role === 'admin' || r.authorId === m?.id)
    if (q) rows = rows.filter((r) => (r.title + r.body).toLowerCase().includes(q.toLowerCase()))
    if (filter.gen) rows = rows.filter((r) => String(r.gen) === String(filter.gen))
    rows.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || +new Date(b.createdAt) - +new Date(a.createdAt))
    return { total: rows.length, items: rows.slice((page - 1) * size, page * size) }
  },
  async boardGet(board, id) {
    gate('member', board)
    await delay()
    const r = load()[board].find((x) => x.id === id)
    if (!r) { const e = new Error('게시글을 찾을 수 없습니다.'); e.status = 404; throw e }
    r.views = (r.views || 0) + 1; save(); return { ...r }
  },
  async boardSave(board, data, role) {
    await delay(260)
    const m = me(); need(m)
    if (role === 'alumni') need(canAccess('alumniWrite', m.role, m.grants), '운영진이 부여한 권한이 필요합니다.') // 졸업생은 grants 에 alumniWrite 가 있어야 작성
    else if (role !== 'any') need(m.role === role || m.role === 'admin')
    const d = load()
    if (data.id) { const t = d[board].find((x) => x.id === data.id); need(t && (m.role === 'admin' || t.authorId === m.id)); Object.assign(t, data) }
    else {
      const rec = { ...data, id: uid(), author: data.showName === false ? `${m.gen}기 졸업생` : m.name, authorId: m.id, createdAt: now(), views: 0 }
      if (board === 'alumni') { rec.status = m.role === 'admin' ? 'approved' : 'pending'; rec.gen = m.gen }
      d[board].unshift(rec)
    }
    save(); return true
  },
  async boardDelete(board, id) { need(me()?.role === 'admin'); const d = load(); d[board] = d[board].filter((x) => x.id !== id); save() },
  async alumniApprove(id, status) { need(me()?.role === 'admin'); load().alumni.find((x) => x.id === id).status = status; save() },

  // library
  async libraryList({ cat, tag, q, sort = 'new' } = {}) {
    gate('member', 'library')
    await delay()
    const m = me(); let rows = [...load().library]
    if (!m) rows = rows.filter((r) => r.public)
    if (cat) rows = rows.filter((r) => r.cat === cat)
    if (tag) rows = rows.filter((r) => r.tags.includes(tag))
    if (q) rows = rows.filter((r) => (r.title + r.desc).toLowerCase().includes(q.toLowerCase()))
    rows.sort((a, b) => (sort === 'hot' ? b.views - a.views : +new Date(b.createdAt) - +new Date(a.createdAt)))
    return rows
  },
  async libraryAdd(d) { gate('member', 'library'); await delay(500); const m = me(); need(m); load().library.unshift({ ...d, id: uid(), author: m.name, gen: m.gen, views: 0, createdAt: now() }); save() },
  async libraryView(id) { const r = load().library.find((x) => x.id === id); if (r) { r.views++; save() } },

  // study / assignments
  async studies() { gate('member', 'study'); await delay(); const d = load(); return d.studies.map((s) => stView(s, d)) },
  async study(id) { gate('member', 'study'); await delay(); const d = load(); const s = d.studies.find((x) => x.id === id); return s ? stView(s, d) : undefined },

  // ----- 스터디 멤버십: 멘토·운영진 = 멘티 초대 / 신청 수락 / 방출
  async studyMentorCandidates() { gate('admin'); const d = load(); return d.users.filter((u) => u.role === 'member' || u.role === 'admin').map((u) => ({ id: u.id, name: u.name, gen: u.gen })) },
  async studyCreate(data) {
    gate('admin'); await delay(250); const d = load()
    const title = String(data.title || '').trim(); if (title.length < 2 || title.length > 60) throw bad('스터디 이름은 2~60자입니다.')
    const gen = Number(data.gen); if (!Number.isInteger(gen) || gen < 1 || gen > 99) throw bad('기수는 1~99 입니다.')
    const mentor = d.users.find((u) => u.id === data.mentorId && (u.role === 'member' || u.role === 'admin')); if (!mentor) throw bad('멘토를 선택하세요.')
    const s = { id: uid(), title, field: String(data.field || '').trim().slice(0, 20) || '기타', gen, period: String(data.period || '').slice(0, 40), desc: String(data.desc || '').slice(0, 500), status: 'open', weeks: [], mentor: mentor.name, members: [{ userId: mentor.id, name: mentor.name, role: 'mentor', joinedAt: now() }] }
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
    if (s.status !== 'open') throw bad('종료된 스터디에는 참여할 수 없습니다.', 409)
    if (stRoleOf(s, u.id)) throw bad('이미 참여 중인 스터디입니다.', 409)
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
    return d.assignments.filter((a) => a.studyId === studyId).map((a) => ({
      ...a,
      mine: d.submissions.find((s) => s.assignmentId === a.id && s.userId === m?.id) || null,
      submissions: m?.role === 'admin' ? d.submissions.filter((s) => s.assignmentId === a.id) : undefined,
    }))
  },
  async createAssignment(d) { need(me()?.role === 'admin'); load().assignments.push({ ...d, id: uid() }); save() },
  async submit(assignmentId, d) {
    gate('member', 'study'); await delay(400); const m = me(); need(m)
    const db_ = load(); const a = db_.assignments.find((x) => x.id === assignmentId)
    if (new Date(a.due) < new Date()) { const e = new Error('마감된 과제입니다.'); e.status = 409; throw e }
    const prev = db_.submissions.find((s) => s.assignmentId === assignmentId && s.userId === m.id)
    if (prev) Object.assign(prev, d, { createdAt: now(), status: 'submitted' })
    else db_.submissions.push({ ...d, id: uid(), assignmentId, userId: m.id, userName: m.name, createdAt: now(), status: 'submitted' })
    save()
  },
  async feedback(submissionId, { score, feedback }) { need(me()?.role === 'admin'); Object.assign(load().submissions.find((s) => s.id === submissionId), { score, feedback, status: 'reviewed' }); save() },

  // wiki — 기수별 멤버 디렉터리. 열람은 누구나, 편집은 부원·운영진 (gate)
  // 원본(wiki.mjsec.kr 이전 데이터)은 정적 JSON 이고, 수정·신규·삭제분만 localStorage 에 덧씌운다.
  async wikiTree() {
    const base = await wikiBase(); const e = load().wikiEdits
    const gens = base.generations.map((g) => ({ ...g, members: g.members.filter((m) => !e.deleted.includes(m.path)).map((m) => ({ ...m, name: (e.pages[m.path]?.title) || m.name })) }))
    for (const [path, p] of Object.entries(e.pages)) {
      if (base.pages[path] || !path.startsWith('members/')) continue
      const gid = path.split('/')[1]
      let g = gens.find((x) => x.id === gid)
      if (!g) { g = { id: gid, label: gid, term: '', members: [] }; gens.unshift(g) }
      if (!g.members.some((m) => m.path === path)) g.members.push({ name: p.title, path })
    }
    return { intro: base.intro, hof: base.hof, generations: gens }
  },
  async wikiGet(path) {
    await delay(40)
    const base = await wikiBase(); const e = load().wikiEdits
    if (e.deleted.includes(path)) return null
    const p = e.pages[path] || base.pages[path]
    return p ? { path, ...p } : null
  },
  async wikiSave({ path, title, body, isNew }) {
    gate('member', 'wikiEdit'); await delay(240)
    const bad = (msg) => { const x = new Error(msg); x.status = 400; throw x }
    const t = String(title || '').trim()
    if (!t) bad('제목(이름)을 입력하세요.')
    if (String(body || '').length > 100000) bad('본문이 너무 깁니다.')
    if (isNew && (/[\\/?#<>]/.test(t) || t.length > 30)) bad('이름에는 / ? # < > 를 쓸 수 없고 30자 이내여야 합니다.')
    if (!/^members\/[0-9A-Za-z.\-]+\/[^/\\?#<>]+$/u.test(path)) bad('잘못된 문서 경로입니다.')
    const base = await wikiBase(); const e = load().wikiEdits; const m = me()
    const exists = !e.deleted.includes(path) && (e.pages[path] || base.pages[path])
    if (isNew && exists) { const x = new Error('이미 같은 이름의 문서가 있습니다.'); x.status = 409; throw x }
    if (!isNew && !exists) { const x = new Error('문서를 찾을 수 없습니다.'); x.status = 404; throw x }
    e.deleted = e.deleted.filter((x) => x !== path)
    e.pages[path] = { title: t, body, updatedBy: m.name, updatedAt: now() }
    save(); return { path }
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
    gate('member', cmtFeature(target))
    await delay(80)
    return load().comments.filter((c) => c.target === target).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  },
  async commentCounts(prefix) {
    gate('member', cmtFeature(prefix))
    const out = {}
    load().comments.filter((c) => c.target.startsWith(prefix)).forEach((c) => { out[c.target] = (out[c.target] || 0) + 1 })
    return out
  },
  async commentAdd(target, body) {
    gate('member', cmtFeature(target))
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
  async progressSave({ id, projectId, week, title, summary, checklist, body, percent, status }) {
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
    if (id) {
      const x = d.progress.find((r) => r.id === id); if (!x || x.projectId !== projectId) throw bad('게시글을 찾을 수 없습니다.', 404)
      need(x.authorId === u.id || can('moderate', role, u.role))
      Object.assign(x, { week: w, title: t, summary: sm, checklist: list, body: body || '', percent: Math.round(pc), status, updatedAt: now() })
    } else {
      need(can('postProgress', role, u.role)) // 참여자만 작성 (운영진도 참여자가 아니면 불가)
      if (p.status === 'done') throw bad('종료된 프로젝트에는 새 보고서를 올릴 수 없습니다.', 409)
      d.progress.unshift({ id: uid(), projectId, week: w, title: t, summary: sm, checklist: list, body: body || '', percent: Math.round(pc), status, authorId: u.id, author: u.name, authorRole: role, createdAt: now() })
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
    const solvers = d.wargame.solves.filter((s) => s.challengeId === id).map((s, i) => ({ name: s.name, at: s.at, order: i + 1 }))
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
  async recruitInfo() { return load().recruit },
  async recruitApply(d) {
    await delay(500); const r = load().recruit
    if (d.website) return true // honeypot
    if (r.applications.some((a) => a.studentNo === d.studentNo)) { const e = new Error('이미 신청한 학번입니다.'); e.status = 409; throw e }
    r.applications.unshift({ ...d, id: uid(), createdAt: now(), status: 'received' }); save(); return true
  },
  async applications() { need(me()?.role === 'admin'); return load().recruit.applications },
  async setApplication(id, status) { need(me()?.role === 'admin'); load().recruit.applications.find((a) => a.id === id).status = status; save() },
  async users() { need(me()?.role === 'admin'); return load().users.filter((u) => ['member', 'alumni', 'admin'].includes(u.role)).map(strip) },
  // 등급 변경(운영진). 졸업생으로 바꾸면 기본 권한(선배의 한마디 작성)만 부여되고, 나머지는 setGrants 로 열어 준다.
  // ※ '운영진 권한 부여·회수'는 회장·부회장 고유 권한이고, 회장 자리는 transferPresidency 로만 넘길 수 있다.
  async setRole(id, role) {
    const a = me(); need(a?.role === 'admin')
    if (!['member', 'alumni', 'admin'].includes(role)) throw bad('잘못된 등급입니다.')
    if (id === a.id) throw bad('자신의 등급은 바꿀 수 없습니다.')
    const u = load().users.find((x) => x.id === id); if (!u || !['member', 'alumni', 'admin'].includes(u.role)) throw bad('사용자를 찾을 수 없습니다.', 404)
    need(u.post !== 'president', '회장 권한은 [회장 권한 위임]으로만 넘길 수 있습니다.')
    if (u.post === 'vice') need(isTop(a), '부회장 변경은 회장만 할 수 있습니다.')
    if (role === 'admin' || u.role === 'admin') need(isLeader(a), '운영진 권한 부여·회수는 회장과 부회장만 할 수 있습니다.')
    if (role === u.role) return
    u.role = role
    delete u.post; delete u.presidentTerm
    if (role === 'alumni') u.grants = cleanGrants(u.grants).length ? cleanGrants(u.grants) : [...ALUMNI_DEFAULT_GRANTS]
    else delete u.grants
    save()
  },
  // 부회장 임명/해임 (회장 전용). id=null 이면 해임(운영진으로 남음). 부회장은 한 명.
  async appointVice(id) {
    const a = me(); need(isTop(a), '부회장 임명은 회장만 할 수 있습니다.')
    const d = load()
    if (id === null) { d.users.forEach((u) => { if (u.post === 'vice') delete u.post }); save(); return true }
    const t = d.users.find((x) => x.id === id); if (!t || !['member', 'alumni', 'admin'].includes(t.role)) throw bad('사용자를 찾을 수 없습니다.', 404)
    if (t.id === a.id) throw bad('회장은 부회장이 될 수 없습니다.')
    d.users.forEach((u) => { if (u.post === 'vice') delete u.post })
    t.role = 'admin'; t.post = 'vice'; delete t.grants; save(); return true
  },
  // 회장 권한 위임 (회장 전용). 새 회장이 모든 권한을 갖고, 이전 회장은 'N기 회장' 직함만 남은 채 부원/졸업생이 된다.
  async transferPresidency(id, { term, formerRole } = {}) {
    await delay(300); const a = me(); need(isTop(a), '회장만 위임할 수 있습니다.')
    const d = load()
    const t = d.users.find((x) => x.id === id); if (!t || !['member', 'alumni', 'admin'].includes(t.role)) throw bad('위임할 사용자를 찾을 수 없습니다.', 404)
    if (t.id === a.id) throw bad('다른 계정에게만 위임할 수 있습니다.')
    const n = Number(term === undefined || term === '' ? (a.presidentTerm || 0) + 1 : term)
    if (!Number.isInteger(n) || n < 1 || n > 99) throw bad('기수는 1~99 사이의 숫자입니다.')
    if (!['member', 'alumni'].includes(formerRole)) throw bad('위임 후 신분(부원/졸업생)을 선택하세요.')
    const old = d.users.find((x) => x.id === a.id)
    // 새 회장
    t.role = 'admin'; t.post = 'president'; t.presidentTerm = n; t.terms = [...(t.terms || []), { post: 'president', term: n }]; delete t.grants
    // 이전 회장: 권한 전부 이양, 명예 직함(terms)만 남김
    delete old.post; delete old.presidentTerm; old.terms = old.terms?.length ? old.terms : [{ post: 'president', term: a.presidentTerm || n - 1 }]
    old.role = formerRole
    if (formerRole === 'alumni') old.grants = [...ALUMNI_DEFAULT_GRANTS]; else delete old.grants
    save(); return true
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
