// 프로젝트 권한 시나리오 검증 (mock API 를 Node 에서 직접 실행)
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const W = new URL('../src/lib/api.js', import.meta.url).href
const { api } = await import(W)

let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const as = (u) => api.login(u, u === 'admin' ? 'admin1234' : u === 'alumni' ? 'alumni1234' : 'member1234')

console.log('— 비로그인 / 졸업생')
await api.logout()
await throws('guest projectList', () => api.projectList(), 401)
await throws('guest progressFeed', () => api.progressFeed(), 401)
await as('alumni')
await throws('alumni projectList', () => api.projectList(), 403)
await throws('alumni commentList', () => api.commentList('project:pj1'), 403)

console.log('— 역할 판정 (pj1: member=PM, member2=PL, member3=팀원)')
await as('member'); ok('PM role', (await api.projectGet('pj1')).myRole === 'PM')
await as('member2'); ok('PL role', (await api.projectGet('pj1')).myRole === 'PL')
await as('member3'); ok('MEMBER role', (await api.projectGet('pj1')).myRole === 'MEMBER')

console.log('— 팀원(member3)')
await throws('팀원 정보수정 불가', () => api.projectUpdate('pj1', { title: '해킹' }), 403)
await throws('팀원 역할변경 불가', () => api.projectSetRole('pj1', 'u4', 'MEMBER'), 403)
await throws('팀원 지원자조회 불가', () => api.projectApplications('pj3'), 403)
await throws('팀원 프로젝트삭제 불가', () => api.projectDelete('pj1'), 403)
await api.progressSave({ projectId: 'pj1', week: 7, title: '팀원 작성', body: 'x', percent: 66, status: 'onTrack' }); ok('팀원 진행사항 작성 가능', true)
const feed1 = await api.progressFeed({ week: 7 }); const mine = feed1.find((x) => x.title === '팀원 작성'); ok('피드에 노출', !!mine)
await throws('팀원은 타인 글 수정 불가', () => api.progressSave({ id: 'pg1', projectId: 'pj1', week: 1, title: 't', body: '', percent: 5, status: 'onTrack' }), 403)
await throws('팀원은 타인 글 삭제 불가', () => api.progressDelete('pg1'), 403)

console.log('— 비참여 부원 / 운영진')
await as('member3')
await throws('비참여자 진행사항 작성 불가(pj3)', () => api.progressSave({ projectId: 'pj3', week: 1, title: 't', body: '', percent: 1, status: 'onTrack' }), 403)
const c = await api.commentAdd('progress:pg1', '비참여 부원도 댓글 가능'); ok('비참여 부원 댓글 가능', !!c.id)
await as('admin')
await throws('운영진도 비참여면 작성 불가', () => api.progressSave({ projectId: 'pj1', week: 8, title: 't', body: '', percent: 70, status: 'onTrack' }), 403)

console.log('— PL(member2)')
await as('member2')
await api.projectUpdate('pj1', { summary: 'PL 수정' }); ok('PL 정보수정 가능', (await api.projectGet('pj1')).summary === 'PL 수정')
await throws('PL 역할변경 불가', () => api.projectSetRole('pj1', 'u5', 'PL'), 403)
await throws('PL 프로젝트삭제 불가', () => api.projectDelete('pj1'), 403)
await api.progressSave({ id: mine.id, projectId: 'pj1', week: 7, title: 'PL이 수정', body: '', percent: 66, status: 'onTrack' }); ok('PL 타인 글 수정 가능', true)
await api.commentDelete(c.id); ok('PL 댓글 정리 가능', !(await api.commentList('progress:pg1')).some((x) => x.id === c.id))

console.log('— 모집/지원 (pj3: PM=member2)')
await as('member3')
await api.projectApply('pj3', { position: 'Python 개발', message: '지원합니다' }); ok('부원 지원 가능(허가 불필요)', true)
await throws('중복 지원 불가', () => api.projectApply('pj3', { position: '', message: 'x' }), 409)
await throws('참여 중 프로젝트 지원 불가', () => api.projectApply('pj1', { position: '', message: 'x' }), 409)
await as('member2')
const apps = await api.projectApplications('pj3'); const app = apps.find((a) => a.userId === 'u5'); ok('PM 지원자 조회', !!app)
await api.projectDecide(app.id, 'accepted'); ok('수락 → 팀원 추가', (await api.projectGet('pj3')).members.some((m) => m.userId === 'u5' && m.role === 'MEMBER'))
await throws('이미 처리된 지원서', () => api.projectDecide(app.id, 'accepted'), 409)

console.log('— PM 위임 / 탈퇴 / 생성')
await api.projectSetRole('pj3', 'u5', 'PM'); const g = await api.projectGet('pj3')
ok('PM 위임: 새 PM', g.members.find((m) => m.userId === 'u5').role === 'PM'); ok('PM 위임: 기존 PM→PL', g.members.find((m) => m.userId === 'u4').role === 'PL')
await as('member'); await throws('PM 은 탈퇴 불가', () => api.projectLeave('pj1'), 400)
await as('member3'); const created = await api.projectCreate({ title: '새 프로젝트', summary: '', desc: '', tags: ['a'], lookingFor: [], weeks: 4, maxMembers: 3, startDate: '2026-12-01', status: 'planning', recruiting: true })
ok('부원 누구나 생성(허가 불필요) → PM', (await api.projectGet(created.id)).myRole === 'PM')
await throws('잘못된 입력 거절', () => api.projectCreate({ title: 'a', weeks: 4, maxMembers: 3, startDate: '2026-12-01' }), 400)
await throws('진행률 범위', () => api.progressSave({ projectId: created.id, week: 1, title: 't', body: '', percent: 101, status: 'onTrack' }), 400)

console.log('— 현황 매트릭스')
const m = await api.progressMatrix(); ok('매트릭스 행', m.rows.length >= 4 && m.maxW >= 4); ok('pj1 W6 셀', m.rows.find((r) => r.id === 'pj1').cells[6]?.percent === 61)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
