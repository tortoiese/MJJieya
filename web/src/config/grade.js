// 회원 등급 — 가입 학기 기준 자동 산정 (단일 정의: UI 와 mock API 가 같이 쓴다)
//   가입한 학기 = 1학기차 → 신입부원 / 2학기차 → 준회원 / 3학기차 이상 → 정회원
//   운영진(admin)·졸업생(alumni)은 학기와 무관하게 별도 등급.
// 학기: 1학기 = 3~8월, 2학기 = 9월~다음 해 2월 (1~2월은 전년도 2학기)

export const GRADES = {
  newbie: { label: '신입부원', tone: 'warning', desc: '가입한 첫 학기' },
  associate: { label: '준회원', tone: 'info', desc: '가입 후 두 번째 학기' },
  regular: { label: '정회원', tone: 'success', desc: '가입 후 세 번째 학기부터' },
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

export function gradeKey(user, at = new Date()) {
  if (!user) return null
  if (user.role === 'admin') return user.post === 'president' ? 'president' : user.post === 'vice' ? 'vice' : 'admin'
  if (user.role === 'alumni') return 'alumni'
  if (user.role !== 'member') return null // 승인 대기·거절 등
  const n = semestersSince(user.joinedAt, at)
  return n >= 3 ? 'regular' : n === 2 ? 'associate' : 'newbie'
}

export function gradeOf(user, at = new Date()) {
  const key = gradeKey(user, at)
  return key ? { key, ...GRADES[key], semester: semestersSince(user.joinedAt, at) } : null
}

// 졸업생(alumni)은 별도 등급: 가입으로 생기지 않는다. 운영진이 기존 계정의 등급을 '졸업생'으로 바꾸면
// 그 계정은 운영진이 개별 부여한 기능(grants) 범위 안에서만 움직인다. (아무것도 안 주면 로그인·내 정보만 가능)
export const ALUMNI_FEATURES = [
  { key: 'alumniWrite', label: '선배의 한마디 작성' },
  { key: 'alumni', label: '선배의 한마디 열람' },
  { key: 'notice', label: '공지사항 열람' },
  { key: 'library', label: '자료실' },
  { key: 'study', label: '스터디' },
  { key: 'project', label: '프로젝트' },
  { key: 'wargame', label: 'WARGAME' },
  { key: 'wikiEdit', label: '위키 편집' },
]
export const ALUMNI_DEFAULT_GRANTS = ['alumniWrite']
export const cleanGrants = (g) => [...new Set((Array.isArray(g) ? g : []).filter((k) => ALUMNI_FEATURES.some((f) => f.key === k)))]

// 가입 학년도 기준 기수 (2025 → 9기). 1~2월 가입은 전년도.
export const genOf = (date = new Date()) => Math.floor(semesterIndex(date) / 2) - 2016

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
export const isTop = (u) => u?.role === 'admin' && u.post === 'president'
export const isLeader = (u) => u?.role === 'admin' && (u.post === 'president' || u.post === 'vice')
// 화면 표기: 현직 회장은 'N기 회장', 그 외는 등급 이름
export function postLabel(u) {
  const g = gradeOf(u); if (!g) return ''
  return g.key === 'president' && u.presidentTerm ? `${u.presidentTerm}기 회장` : g.label
}
// 회장직을 마친 사람에게 남는 명예 직함 ('7기 회장'). 현직 회장의 현재 기수는 제외
export const honorTags = (u) => (u?.terms || []).filter((t) => t.post === 'president' && !(u.post === 'president' && t.term === u.presidentTerm)).map((t) => `${t.term}기 회장`)
