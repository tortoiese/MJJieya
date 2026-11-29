// 회원 등급 — 가입 학기 기준 자동 산정 (단일 정의: UI 와 mock API 가 같이 쓴다)
//   가입한 학기 = 1학기차 → 신입부원 / 2학기차 → 준회원 / 3학기차 이상 → 정회원
//   운영진(admin)·졸업생(alumni)은 학기와 무관하게 별도 등급.
// 학기: 1학기 = 3~8월, 2학기 = 9월~다음 해 2월 (1~2월은 전년도 2학기)

export const GRADES = {
  newbie: { label: '신입부원', tone: 'warning', desc: '가입한 첫 학기' },
  associate: { label: '준회원', tone: 'info', desc: '가입 후 두 번째 학기' },
  regular: { label: '정회원', tone: 'success', desc: '가입 후 세 번째 학기부터' },
  founder: { label: '창립자', tone: 'accent', desc: '동아리 창립자 · 회장과 동등한 최상위 권한' },
  president: { label: '회장', tone: 'accent', desc: '최상위 권한 · 운영진 권한 전부 + 부회장 임명 · 회장 위임' },
  vice: { label: '부회장', tone: 'accent', desc: '운영진 권한 전부 + 운영진 권한 부여' },
  admin: { label: '운영진', tone: 'accent', desc: '동아리 운영진' },
  alumni: { label: '졸업생', tone: '', desc: '졸업한 선배' },
}

// 학기 인덱스 (연도*2 + 0:1학기 / 1:2학기)
export function semesterIndex(date) {
  const d = new Date(date)
  const y = d.getFullYear(), m = d.getMonth() + 1
  if (m >= 3 && m <= 8) return y * 2
  return (m >= 9 ? y : y - 1) * 2 + 1
}

export const semesterLabel = (idx) => `${Math.floor(idx / 2)}년 ${idx % 2 === 0 ? 1 : 2}학기`

// 가입 후 몇 번째 학기인지 (가입 학기 = 1)
export function semestersSince(joinedAt, at = new Date()) {
  if (!joinedAt) return 1
  return Math.max(1, semesterIndex(at) - semesterIndex(joinedAt) + 1)
}

// 가입 후 학기 수. 운영진이 등급을 직접 지정한 경우(gradeSet) 그 시점의 학기 수에서 이어서 센다 → 이후 학기가 지나면 자연스럽게 승급
export function semesterCount(user, at = new Date()) {
  if (user?.gradeSet) return Math.max(1, user.gradeSet.n + semesterIndex(at) - semesterIndex(user.gradeSet.at))
  return semestersSince(user?.joinedAt, at)
}

export function gradeKey(user, at = new Date()) {
  if (!user) return null
  if (user.role === 'admin') return user.post === 'founder' ? 'founder' : user.post === 'president' ? 'president' : user.post === 'vice' ? 'vice' : 'admin'
  if (user.role === 'alumni') return 'alumni'
  if (user.role !== 'member') return null // 승인 대기·거절 등
  const n = semesterCount(user, at)
  return n >= 3 ? 'regular' : n === 2 ? 'associate' : 'newbie'
}

export function gradeOf(user, at = new Date()) {
  const key = gradeKey(user, at)
  return key ? { key, ...GRADES[key], semester: semesterCount(user, at) } : null
}

// 졸업생(alumni)은 별도 등급: 가입으로 생기지 않는다. 운영진이 기존 계정의 등급을 '졸업생'으로 바꾸면
// 그 계정은 운영진이 개별 부여한 기능(grants) 범위 안에서만 움직인다. (아무것도 안 주면 로그인·내 정보만 가능)
export const ALUMNI_FEATURES = [
  { key: 'alumniWrite', label: '선배의 한마디 작성' },
  { key: 'alumni', label: '선배의 한마디 열람' },
  { key: 'notice', label: '공지사항 열람' },
  { key: 'free', label: '자유게시판' },
  { key: 'library', label: '자료실' },
  { key: 'study', label: '스터디' },
  { key: 'project', label: '프로젝트' },
  { key: 'wargame', label: 'WARGAME' },
  { key: 'wikiEdit', label: '위키 편집' },
]
export const ALUMNI_DEFAULT_GRANTS = ['alumniWrite']
export const cleanGrants = (g) => [...new Set((Array.isArray(g) ? g : []).filter((k) => ALUMNI_FEATURES.some((f) => f.key === k)))]

// 가입 학년도 기준 기수 (2025 → 9기). 1~2월 가입은 전년도.
// ---- 위키 기수 체계: 학기마다 1기씩 올라간다 (1기 = 2024년 2학기, 5기 = 2026년 2학기). 방학 모집은 4.5기처럼 .5기.
export const isGenNum = (n) => Number.isFinite(n) && n >= 1 && n <= 99 && Number.isInteger(n * 2)
export function genId(num) { // 5 → '5th', 4.5 → '4-5th' (wiki.mjsec.kr 의 경로 규칙)
  const n = Math.floor(num)
  if (num % 1 !== 0) return `${n}-5th`
  const t = n % 100, s = t >= 11 && t <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')
  return `${n}${s}`
}
export function genNum(id) { // 경로 규칙의 역변환. 알 수 없는 id 는 null
  let m = /^(\d+)-5th$/.exec(id || ''); if (m) return Number(m[1]) + 0.5
  m = /^(\d+)(st|nd|rd|th)$/.exec(id || ''); return m ? Number(m[1]) : null
}
// 기수 → 학기 표기. 3 → '2025년 2학기', 3.5 → '2026년 겨울방학'
export function genTerm(num) {
  const n = Math.floor(num), idx = n + 4048, year = Math.floor(idx / 2), first = idx % 2 === 0
  if (num % 1 === 0) return `${year}년 ${first ? 1 : 2}학기`
  return first ? `${year}년 여름방학` : `${year + 1}년 겨울방학`
}
// 날짜 → 모집하는 기수 (3~6월 N기, 7~8월 N.5기, 9~12월 N+1기, 1~2월 N+.5기)
export function recruitGen(date = new Date()) {
  const d = new Date(date), m = d.getMonth() + 1
  const base = Math.max(1, semesterIndex(d) - 4048)
  const num = m === 7 || m === 8 || m === 1 || m === 2 ? base + 0.5 : base
  return { num, id: genId(num), label: `${num}기`, term: genTerm(num) }
}
export const genOf = (date = new Date()) => recruitGen(date).num

// 다음 등급이 되는 학기의 시작 시점 안내용
export function nextGrade(user, at = new Date()) {
  const key = gradeKey(user, at)
  if (key === 'newbie') return { key: 'associate', label: GRADES.associate.label, at: semesterLabel(semesterIndex(at) + 1) }
  if (key === 'associate') return { key: 'regular', label: GRADES.regular.label, at: semesterLabel(semesterIndex(at) + 1) }
  return null
}

// ---- 회장 / 부회장 (role 은 모두 'admin' → 운영진 권한을 전부 갖고, 직위(post)로 추가 권한을 구분)
//   회장(president): 최상위. 부회장 임명·해임, 회장 권한 위임, 운영진 권한 부여
//   부회장(vice)    : 운영진 권한 부여(+회수)
//   운영진(admin)   : 그 외 모든 관리 기능. 단, 운영진 권한 부여/회수는 회장·부회장 고유 권한
export const isTop = (u) => u?.role === 'admin' && (u.post === 'president' || u.post === 'founder')
export const isLeader = (u) => u?.role === 'admin' && (u.post === 'president' || u.post === 'vice' || u.post === 'founder')
// 화면 표기: 현직 회장은 'N기 회장', 그 외는 등급 이름
export function postLabel(u) {
  const g = gradeOf(u); if (!g) return ''
  return g.key === 'president' && u.presidentTerm ? `${u.presidentTerm}기 회장` : g.label
}
// 회장직을 마친 사람에게 남는 명예 직함 ('7기 회장'). 현직 회장의 현재 기수는 제외
export const honorTags = (u) => (u?.terms || []).filter((t) => t.post === 'president' && !(u.post === 'president' && t.term === u.presidentTerm)).map((t) => `${t.term}기 회장`)

// ---- 등급 부여 규칙 (UI 와 mock API 가 같은 정의를 쓴다)
//   계급: 창립자 = 회장(3) > 부회장(2) > 운영진(1) > 부원·졸업생(0)
//   · 자기보다 낮은 계급의 계정만 변경할 수 있고, 자기보다 낮은 등급만 부여할 수 있다. (같은 계급끼리는 서로 변경 불가)
//   · 창립자 등급은 창립자만 부여하며 회수할 수 없다. 회장 자리는 [회장 위임/지정]으로만 바뀐다.
export const GRADE_RANK = { founder: 3, president: 3, vice: 2, admin: 1, regular: 0, associate: 0, newbie: 0, alumni: 0, member: 0 }
export const rankOf = (u) => (u?.role === 'admin' ? (u.post === 'founder' || u.post === 'president' ? 3 : u.post === 'vice' ? 2 : 1) : 0)
export const GRADE_CHOICES = ['founder', 'president', 'vice', 'admin', 'regular', 'associate', 'newbie', 'alumni']
// 이 계정(actor)이 다른 사람에게 부여할 수 있는 등급 목록
export function assignableGrades(actor) {
  const r = rankOf(actor)
  return GRADE_CHOICES.filter((k) => (k === 'founder' ? actor?.post === 'founder' : k === 'president' ? isTop(actor) : GRADE_RANK[k] < r))
}

// ---- 위키 편집 범위: 신입부원·졸업생(권한을 부여받은 경우)은 본인 위키 문서만, 준회원 이상·운영진은 자유롭게 편집한다.
export const wikiOwnOnly = (u) => { const k = gradeKey(u); return k === 'newbie' || k === 'alumni' }
