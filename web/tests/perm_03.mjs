// 3차 시나리오: 스터디 멘토/멘티 권한(초대·신청 수락·방출), 명예의 전당 상세
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const W = new URL('../src/lib/api.js', import.meta.url).href
const { api } = await import(W)
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const as = (u) => api.login(u, u === 'admin' ? 'admin1234' : u === 'alumni' ? 'alumni1234' : 'member1234')
const mem = async (id, uid) => (await api.study(id)).members.find((m) => m.userId === uid)

console.log('— 접근 / 마이그레이션  (s1 멘토=운영진, s2 멘토=정하늘(member2), s3 종료)')
await api.logout(); await throws('guest 스터디 목록', () => api.studies(), 401)
await as('alumni'); await throws('alumni 스터디 목록', () => api.studies(), 403)
await as('member')
const s2 = await api.study('s2'); ok('s2 멘토 = 정하늘(u4)', s2.members.find((m) => m.role === 'mentor').userId === 'u4' && s2.mentor === '정하늘')
ok('s1 멘토 = 운영진(u1)', (await api.study('s1')).members.find((m) => m.role === 'mentor').userId === 'u1')
ok('내 역할(s2=멘티)', s2.myRole === 'mentee'); ok('비참여 스터디 myRole=null', (await api.study('s3')).myRole === null)

console.log('— 멘티(member=김명지)는 관리 불가')
await throws('멘티 초대후보 조회 불가', () => api.studyInvitable('s2'), 403)
await throws('멘티 초대 불가', () => api.studyInvite('s2', 'u5'), 403)
await throws('멘티 방출 불가', () => api.studyRemoveMember('s2', 'n:강도윤'), 403)
await throws('멘티 신청목록 조회 불가', () => api.studyJoins('s2'), 403)
await throws('멘티 멘토변경 불가', () => api.studySetMentor('s2', 'u2'), 403)
await throws('멘티 스터디 개설 불가', () => api.studyCreate({ title: 'xx', gen: 1, mentorId: 'u2' }), 403)

console.log('— 멘토(member2=정하늘, s2): 초대')
await as('member2')
const cand = await api.studyInvitable('s2'); ok('초대후보에 오서준 포함, 기존 멘티·운영진·졸업생 제외', cand.some((u) => u.id === 'u5') && !cand.some((u) => u.id === 'u2' || u.id === 'u1' || u.id === 'u3' || u.id === 'u4'))
await api.studyInvite('s2', 'u5'); ok('멘토 초대 가능', true)
await throws('중복 초대 불가', () => api.studyInvite('s2', 'u5'), 409)
await throws('기존 멘티 초대 불가', () => api.studyInvite('s2', 'u2'), 409)
await throws('운영진 계정은 초대 대상 아님', () => api.studyInvite('s2', 'u1'), 400)
await throws('존재하지 않는 사용자', () => api.studyInvite('s2', 'zzz'), 400)
await throws('멘토는 다른 스터디(s1) 관리 불가', () => api.studyInvite('s1', 'u3'), 403)
await as('member3'); const inv = await api.myStudyInvites(); ok('초대받은 사람에게 보임', inv.length === 1 && inv[0].studyId === 's2')
await as('member'); await throws('남의 초대에 응답 불가', () => api.studyRespond(inv[0].id, true), 404)
await as('member3'); await api.studyRespond(inv[0].id, true); ok('초대 수락 → 멘티', (await mem('s2', 'u5'))?.role === 'mentee')
await throws('이미 처리된 초대', () => api.studyRespond(inv[0].id, true), 409)

console.log('— 멘토: 방출')
await as('member')   // 멘티가 3번 오서준을 방출하려는 시도
await throws('멘티는 방출 불가', () => api.studyRemoveMember('s2', 'u5'), 403)
await as('member2')
await throws('멘토는 방출 불가(멘토 대상)', () => api.studyRemoveMember('s2', 'u4'), 400)
await throws('없는 멤버 방출', () => api.studyRemoveMember('s2', 'n:없는사람'), 404)
await api.studyRemoveMember('s2', 'u5'); ok('멘토 방출 가능', !(await mem('s2', 'u5')))
await api.studyRemoveMember('s2', 'n:강도윤'); ok('이름만 있는 멘티도 방출', !(await api.study('s2')).members.some((m) => m.name === '강도윤'))

console.log('— 참여 신청 → 멘토 수락/거절')
await as('admin'); await api.setGrade('u5', 'associate') // 신입은 직접 신청 불가 → 준회원으로 올려서 신청 흐름을 검증
await as('member3'); await api.studyApply('s2', '참여하고 싶어요')
await throws('중복 신청 불가', () => api.studyApply('s2', ''), 409)
await throws('종료 스터디 신청 불가(s3)', () => api.studyApply('s3', ''), 409)
await throws('참여 중 스터디 신청 불가(s1)', () => api.studyApply('s1', ''), 409)
ok('myJoin 표시', (await api.study('s2')).myJoin?.type === 'application')
await as('member'); await throws('멘티는 수락 불가', async () => { const j = (await (async () => { await as('member2'); return api.studyJoins('s2') })()).find((x) => x.type === 'application'); await as('member'); return api.studyDecide(j.id, 'accepted') }, 403)
await as('member2'); const app1 = (await api.studyJoins('s2')).find((x) => x.type === 'application' && x.status === 'pending'); ok('멘토가 신청 조회', !!app1 && app1.message === '참여하고 싶어요')
ok('pending 카운트', (await api.study('s2')).pending === 1)
await api.studyDecide(app1.id, 'accepted'); ok('멘토 수락 → 멘티', (await mem('s2', 'u5'))?.role === 'mentee')
await throws('이미 처리된 신청', () => api.studyDecide(app1.id, 'accepted'), 409)
await api.studyRemoveMember('s2', 'u5')
await as('member3'); await api.studyApply('s2', 'again'); await as('member2')
const app2 = (await api.studyJoins('s2')).find((x) => x.type === 'application' && x.status === 'pending'); await api.studyDecide(app2.id, 'rejected'); ok('거절하면 멘티가 되지 않음', !(await mem('s2', 'u5')))

console.log('— 초대 취소')
await api.studyInvite('s2', 'u5'); const sent = (await api.studyJoins('s2')).find((x) => x.type === 'invite' && x.status === 'pending')
await api.studyCancelInvite(sent.id); await as('member3'); ok('취소된 초대는 사라짐', (await api.myStudyInvites()).length === 0)

console.log('— 운영진(admin)은 모든 스터디에서 같은 권한')
await as('admin')
await api.studyInvite('s2', 'u5'); ok('운영진 초대(멘토 아님)', true)
const aj = (await api.studyJoins('s2')).find((x) => x.type === 'invite' && x.status === 'pending'); await api.studyCancelInvite(aj.id)
await as('member3'); await api.studyApply('s2', 'admin accept test'); await as('admin')
const aj2 = (await api.studyJoins('s2')).find((x) => x.type === 'application' && x.status === 'pending'); await api.studyDecide(aj2.id, 'accepted'); ok('운영진 수락', !!(await mem('s2', 'u5')))
await api.studyRemoveMember('s2', 'u5'); ok('운영진 방출', !(await mem('s2', 'u5')))
await throws('종료 스터디 초대 불가', () => api.studyInvite('s3', 'u5'), 409)

console.log('— 개설 / 멘토 변경 (운영진만)')
const created = await api.studyCreate({ title: '새 스터디', field: '웹', gen: 9, period: '2026.12', desc: 'd', mentorId: 'u5' })
const cs = await api.study(created.id); ok('운영진 스터디 개설 + 멘토 지정', cs.mentor === '오서준' && cs.members.length === 1)
await throws('멘토 후보가 아닌 사용자(졸업생)', () => api.studyCreate({ title: '또 다른', gen: 9, mentorId: 'u3' }), 400)
await api.studySetMentor('s2', 'u5'); const s2b = await api.study('s2')
ok('멘토 변경: 새 멘토', s2b.members.find((m) => m.userId === 'u5').role === 'mentor'); ok('멘토 변경: 기존 멘토→멘티', s2b.members.find((m) => m.userId === 'u4').role === 'mentee'); ok('멘토 필드 동기화', s2b.mentor === '오서준')
await as('member2'); await throws('전 멘토는 권한 상실', () => api.studyInvitable('s2'), 403)
await as('member3'); ok('새 멘토는 권한 획득', (await api.studyInvitable('s2')).length >= 0)

console.log('— 탈퇴')
await as('member2'); await api.studyLeave('s2'); ok('멘티 탈퇴', !(await mem('s2', 'u4')))
await as('member3'); await throws('멘토는 탈퇴 불가', () => api.studyLeave('s2'), 400)

console.log('— 명예의 전당 상세 (공개)')
await api.logout()
const h = await api.hofGet('h1'); ok('상세 로드(로그인 불필요)', h.event === '교내 CTF' && h.detail.includes('대회 개요') && !!h.date && !!h.organizer)
ok('목록 항목 모두 상세 있음', (await api.hof()).every((x) => x.detail && x.date))
ok('없는 기록은 null', (await api.hofGet('nope')) === null)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
