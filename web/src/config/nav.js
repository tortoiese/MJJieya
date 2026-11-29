// children: 항목 안의 소주제(탭). 상단 메뉴 호버 드롭다운과 모바일 메뉴에 바로가기로 보여준다(쿼리 ?tab= 로 해당 탭이 열림).
// 메뉴 / 라우트 단일 레지스트리. 항목 하나를 추가하면 메뉴·가드·모바일 메뉴에 자동 반영된다.
// access: public | member | admin | alumniWrite
//   member      = 현역 부원 + 운영진 (LMS 전체는 무조건 이 등급 이상)
//   alumniWrite = 졸업생 + 운영진 (선배의 한마디 작성 화면 하나에만 사용. LMS 열람 권한이 아님)
// LMS 기능(공지/자료실/스터디/과제/선배의 한마디)은 /lms/* 상대경로 아래에 올라간다.
export const LMS_BASE = '/lms'

export const NAV_ITEMS = [
  { key: 'about', group: 'about', label: '소개', desc: 'MJSEC은 어떤 동아리인가요', path: '/about', access: 'public', children: [{ label: '소개', path: '/about' }, { label: '활동 사진', path: '/about?tab=gallery' }] },
  { key: 'hof', group: 'about', label: '명예의 전당', desc: 'CTF 입상과 수상 기록', path: '/hall-of-fame', access: 'public' },
  { key: 'recruit', group: 'about', label: '입부 신청', desc: '신입 부원 모집', path: '/recruit', access: 'public', cta: true, guestOnly: true },
  { key: 'notice', group: 'lms', label: '공지사항', desc: '동아리 소식과 일정', path: `${LMS_BASE}/notice`, access: 'member', children: [{ label: '동아리 공지', path: `${LMS_BASE}/notice` }, { label: 'CTF', path: `${LMS_BASE}/notice?tab=ctf` }, { label: '보안 채용공고', path: `${LMS_BASE}/notice?tab=job` }, { label: '부트캠프', path: `${LMS_BASE}/notice?tab=bootcamp` }] },
  { key: 'free', group: 'lms', label: '자유게시판', desc: '부원끼리 자유롭게 이야기하는 공간', path: `${LMS_BASE}/free`, access: 'member' },
  { key: 'library', group: 'lms', label: '자료실', desc: '세미나·학습 자료', path: `${LMS_BASE}/library`, access: 'member' },
  { key: 'study', group: 'lms', label: '스터디', desc: '커리큘럼과 과제 제출', path: `${LMS_BASE}/study`, access: 'member' },
  { key: 'project', group: 'lms', label: '프로젝트', desc: '팀 프로젝트 모집 · 주차별 진행 현황', path: `${LMS_BASE}/project`, access: 'member' },
  { key: 'wargame', group: 'lms', label: 'WARGAME', desc: '문제 풀이 · 문제 업로드 · 스코어보드', path: `${LMS_BASE}/wargame`, access: 'member' },
  { key: 'alumni', group: 'lms', label: '선배의 한마디', desc: '졸업생이 전하는 이야기', path: `${LMS_BASE}/alumni`, access: 'member' },
  { key: 'wiki', group: 'wiki', label: '위키', desc: '기수별 부원 소개 · 누구나 열람', path: '/wiki', access: 'public' },
]

// 상단 nav 는 3개 탭만 노출하고, 하위 기능은 호버 드롭다운으로 보여준다.
// 항목을 추가하려면 NAV_ITEMS 에 group 만 지정하면 드롭다운·모바일 메뉴에 자동 반영된다.
export const NAV_GROUPS = [
  { key: 'about', label: 'ABOUT', path: '/about' },
  { key: 'lms', label: 'LMS', path: `${LMS_BASE}/notice` },
  { key: 'wiki', label: 'WIKI', path: '/wiki' },
].map((g) => ({ ...g, items: NAV_ITEMS.filter((i) => i.group === g.key) }))

// 메뉴에는 안 나오지만 가드가 필요한 라우트
export const HIDDEN_ROUTES = [
  { key: 'assignments', path: `${LMS_BASE}/study/:id/assignments`, access: 'member' },
  { key: 'me', path: '/me', access: 'user' },
  { key: 'admin', path: '/admin', access: 'admin' },
  { key: 'hof-new', path: '/hall-of-fame/new', access: 'admin' },
  { key: 'hof-edit', path: '/hall-of-fame/:id/edit', access: 'admin' },
]

// 기존 mjsec.kr/lms/home 등 구 경로 → 새 경로 (nginx 301 과 동일한 매핑, 클라이언트 폴백)
export const LEGACY_REDIRECTS = {
  '/lms/home': '/',
  '/lms/login': '/login',
  '/lms/profile': '/me',
  '/lms/groups': `${LMS_BASE}/study`,
  '/lms/notifications': `${LMS_BASE}/notice`,
}

// 위키: 열람은 public, 편집은 아래 등급
export const WIKI_EDIT_ACCESS = 'member'

// grants/feature: 졸업생(alumni)은 운영진이 부여한 기능(grants)에 해당 feature 가 있을 때만 통과한다.
//   user = 로그인만 하면 됨(내 정보 등) / member = 부원·운영진 + (부여받은) 졸업생 / alumniWrite = 운영진 + (부여받은) 졸업생
export function canAccess(access, role = 'guest', grants = [], feature = null) {
  const granted = role === 'alumni' && !!feature && Array.isArray(grants) && grants.includes(feature)
  switch (access) {
    case 'public': return true
    case 'user': return role !== 'guest'
    case 'member': return role === 'member' || role === 'admin' || granted
    case 'alumniWrite': return role === 'admin' || (role === 'alumni' && Array.isArray(grants) && grants.includes('alumniWrite'))
    case 'admin': return role === 'admin'
    default: return false
  }
}
// 사용자 객체 기반 헬퍼
export const canUse = (user, access, feature) => canAccess(access, user?.role || 'guest', user?.grants, feature)
