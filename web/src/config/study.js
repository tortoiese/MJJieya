// 스터디 역할·권한. UI 와 (mock)API 가 같은 정의를 쓴다. 실제 백엔드에서도 같은 표로 서버측 검증을 해야 한다.
//
// 멘토(스터디 단위 역할)와 운영진은 멘티를 초대하고, 참여 신청을 수락하고, 방출할 수 있다.
//  - 초대(invite)            : 현역 부원을 멘티로 초대 → 초대받은 사람이 수락/거절
//  - 신청 수락(acceptApplicants): 부원이 보낸 참여 신청을 수락/거절
//  - 방출(removeMember)      : 멘티를 스터디에서 내보냄 (멘토는 방출 불가 — 멘토 변경은 운영진만)
export const STUDY_ROLE_LABEL = { mentor: '멘토', mentee: '멘티' }
export const STUDY_PERMS = { mentor: ['invite', 'acceptApplicants', 'removeMember', 'editInfo'] }

// admin(운영진)은 모든 스터디에서 같은 권한을 가진다.
export const canStudy = (action, studyRole, siteRole) => siteRole === 'admin' || (STUDY_PERMS[studyRole] || []).includes(action)
