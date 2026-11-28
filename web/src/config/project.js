// 프로젝트 역할·권한 설정. UI 와 (mock)API 가 같은 정의를 쓴다.
// 실제 백엔드에서도 동일한 표로 서버측 검증을 해야 한다(프론트 가드만으로 권한 처리 금지).
//
// 프로젝트 생성·모집은 운영진 허가가 필요 없다. 만든 사람이 곧 PM 이 된다.
export const ROLE_LABEL = { PM: 'PM', PL: 'PL', MEMBER: '팀원' }
export const ROLE_TONE = { PM: 'accent', PL: 'info', MEMBER: undefined }
export const ROLE_DESC = {
  PM: 'Project Manager — 프로젝트의 책임자. 일정·인원·역할을 총괄합니다.',
  PL: 'Project Leader — 기술/진행 리더. 모집·지원자 심사와 진행사항 관리를 돕습니다.',
  MEMBER: '팀원 — 진행사항을 작성하고 프로젝트에 기여합니다.',
}

export const PERMS = {
  // 팀원 모집(열기·닫기·모집 설정)과 팀원 방출은 PM 만. 지원(초대) 수락·거절은 PM 과 PL.
  PM: ['editInfo', 'manageRecruit', 'manageApplicants', 'setRoles', 'removeMember', 'delete', 'postProgress', 'moderate'],
  PL: ['editInfo', 'manageApplicants', 'postProgress', 'moderate'],
  MEMBER: ['postProgress'],
}

// 권한표(화면 표시용) — 일반 부원(비참여자) 열은 따로 정의
export const PERM_ROWS = [
  ['프로젝트 정보 수정 · GitHub 연결', 'editInfo'],
  ['팀원 모집 열기/닫기 · 모집 설정', 'manageRecruit'],
  ['지원(초대) 수락/거절', 'manageApplicants'],
  ['팀원 방출', 'removeMember'],
  ['역할 변경(PM 위임)', 'setRoles'],
  ['주간 보고서 작성 · 체크리스트 체크', 'postProgress'],
  ['타인의 보고서·댓글 정리', 'moderate'],
  ['프로젝트 삭제', 'delete'],
]

// admin(운영진)은 모더레이션 목적으로 postProgress 를 제외한 모든 권한을 가진다.
export const can = (action, projectRole, siteRole) => (PERMS[projectRole] || []).includes(action) || (siteRole === 'admin' && action !== 'postProgress')

export const PROGRESS_STATUS = {
  onTrack: { label: '순조', tone: 'success', color: 'var(--success)' },
  risk: { label: '지연 우려', tone: 'warning', color: 'var(--warning)' },
  blocked: { label: '막힘', tone: 'danger', color: 'var(--danger)' },
  done: { label: '완료', tone: 'info', color: 'var(--info)' },
}
export const PROJECT_STATUS = {
  planning: { label: '준비 중', tone: 'warning' },
  active: { label: '진행 중', tone: 'success' },
  done: { label: '완료', tone: undefined },
}

// 시작일 기준 현재 주차 (시작 전이면 0, 총 주차를 넘기면 총 주차)
export function currentWeek(p, nowMs = Date.now()) {
  const d = nowMs - new Date(p.startDate).getTime()
  if (d < 0) return 0
  return Math.min(p.weeks, Math.floor(d / (7 * 864e5)) + 1)
}
