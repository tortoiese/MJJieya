// 5차: 회장 / 부회장 / 운영진 권한 분리, 부회장 임명, 회장 권한 위임
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api, session } = await import(B + 'lib/api.js')
const G = await import(B + 'config/grade.js')
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const find = async (id) => { await as('president').catch(() => {}); return null }
const row = async (viewer, id) => { await as(viewer); return (await api.users()).find((u) => u.id === id) }

console.log('— 등급 표기')
const pres = await as('president'), vice = await as('vice'), adm = await as('admin')
ok('회장', G.gradeKey(pres) === 'president' && G.postLabel(pres) === '10기 회장')
ok('부회장', G.gradeKey(vice) === 'vice' && G.postLabel(vice) === '부회장'); ok('운영진', G.gradeKey(adm) === 'admin' && G.postLabel(adm) === '운영진')
ok('현직 회장에는 명예 직함 중복 표기 없음', G.honorTags(pres).length === 0)
ok('모두 admin 권한(기존 운영진 기능 전부 사용)', [pres, vice, adm].every((u) => u.role === 'admin'))
for (const u of ['president', 'vice', 'admin']) { await as(u); ok(`${u}: 관리 기능(사용자/입부 신청/졸업생권한)`, (await api.users()).length > 0 && Array.isArray(await api.applications())) }
ok('isTop/isLeader', G.isTop(pres) && !G.isTop(vice) && G.isLeader(pres) && G.isLeader(vice) && !G.isLeader(adm))

console.log('— 운영진 권한 부여는 회장·부회장 고유 권한')
await as('admin')
await throws('일반 운영진은 운영진 권한 부여 불가', () => api.setRole('u2', 'admin'), 403)
await throws('일반 운영진은 운영진 회수 불가(부회장)', () => api.setRole('u7', 'member'), 403)
await throws('일반 운영진은 회장 변경 불가', () => api.setRole('u6', 'member'), 403)
await api.setRole('u2', 'alumni'); await api.setRole('u2', 'member'); ok('일반 운영진도 부원↔졸업생 전환은 가능', true)
await as('member'); await throws('부원은 불가', () => api.setRole('u4', 'admin'), 403)
await as('vice')
await api.setRole('u4', 'admin'); ok('부회장: 운영진 권한 부여', (await row('vice', 'u4')).role === 'admin' && !(await row('vice', 'u4')).post)
await as('member2'); ok('부여 즉시 반영: member2 관리 기능 사용', (await api.users()).length > 0)
await as('vice'); await api.setRole('u4', 'member'); ok('부회장: 운영진 권한 회수', (await row('vice', 'u4')).role === 'member')
await as('vice')
await throws('부회장도 회장 변경 불가', () => api.setRole('u6', 'member'), 403)
await throws('부회장 자신 변경 불가', () => api.setRole('u7', 'member'), 400)
await throws('부회장은 부회장 임명 불가', () => api.appointVice('u2'), 403)
await throws('부회장은 회장 위임 불가', () => api.transferPresidency('u2', { term: 11, formerRole: 'member' }), 403)
await as('president')
await throws('회장도 setRole 로 자신/회장 변경 불가', () => api.setRole('u6', 'member'), 400)

console.log('— 부회장 임명 (회장 전용)')
await as('admin'); await throws('운영진 임명 불가', () => api.appointVice('u2'), 403)
await as('president')
await throws('존재하지 않는 사용자', () => api.appointVice('zzz'), 404); await throws('회장 본인 불가', () => api.appointVice('u6'), 400)
await api.appointVice('u2')   // 일반 부원 김명지를 부회장으로
let u2 = await row('president', 'u2'); ok('임명 → 운영진 + 부회장', u2.role === 'admin' && u2.post === 'vice')
ok('기존 부회장은 직위만 해제(운영진 유지)', (await row('president', 'u7')).role === 'admin' && !(await row('president', 'u7')).post)
ok('부회장은 한 명', (await api.users()).filter((u) => u.post === 'vice').length === 1)
await as('member'); ok('임명된 부원의 등급 표기', G.gradeKey(session.get()) === 'vice')
await as('president'); await api.appointVice(null); u2 = await row('president', 'u2'); ok('해임 → 운영진으로 남음', u2.role === 'admin' && !u2.post)
await api.appointVice('u7'); ok('원래 부회장 재임명', (await row('president', 'u7')).post === 'vice')
await as('vice'); await as('president'); await api.setRole('u2', 'member')

console.log('— 회장 권한 위임')
await as('admin'); await throws('운영진 위임 불가', () => api.transferPresidency('u4', { term: 11, formerRole: 'member' }), 403)
await as('vice'); await throws('부회장 위임 불가', () => api.transferPresidency('u4', { term: 11, formerRole: 'member' }), 403)
await as('president')
await throws('자신에게 위임 불가', () => api.transferPresidency('u6', { term: 11, formerRole: 'member' }), 400)
await throws('없는 사용자', () => api.transferPresidency('zzz', { term: 11, formerRole: 'member' }), 404)
await throws('기수 잘못됨(0)', () => api.transferPresidency('u4', { term: 0, formerRole: 'member' }), 400)
await throws('기수 잘못됨(소수)', () => api.transferPresidency('u4', { term: 1.5, formerRole: 'member' }), 400)
await throws('기수 잘못됨(문자)', () => api.transferPresidency('u4', { term: 'x', formerRole: 'member' }), 400)
await throws('위임 후 신분 잘못됨(admin)', () => api.transferPresidency('u4', { term: 11, formerRole: 'admin' }), 400)
await throws('위임 후 신분 누락', () => api.transferPresidency('u4', { term: 11 }), 400)
ok('실패한 위임은 아무것도 바꾸지 않음', (await row('president', 'u6')).post === 'president' && (await row('president', 'u4')).role === 'member')
await api.transferPresidency('u4', { term: 11, formerRole: 'alumni' })   // member2(정하늘) 에게 위임, 나는 졸업
const newP = await row('member2', 'u4')
ok('새 회장: admin + 회장 11기', newP.role === 'admin' && newP.post === 'president' && newP.presidentTerm === 11 && G.postLabel(newP) === '11기 회장')
const oldP = (await (async () => { await as('member2'); return api.users() })()).find((u) => u.id === 'u6')
ok('이전 회장: 졸업생 + 직위 없음 + 기본 권한만', oldP.role === 'alumni' && !oldP.post && !oldP.presidentTerm && oldP.grants.join() === 'alumniWrite')
ok('이전 회장은 "10기 회장" 직함이 프로필에 남음', G.honorTags(oldP).join() === '10기 회장')
ok('새 회장 이력', newP.terms.some((t) => t.term === 11))
await as('president')
ok('이전 회장 로그인 = 졸업생', session.get().role === 'alumni')
await throws('이전 회장은 관리 기능 불가', () => api.users(), 403); await throws('위임받을 수 없는 일을 재시도 불가', () => api.transferPresidency('u2', { term: 12, formerRole: 'member' }), 403)
await throws('이전 회장은 부회장 임명 불가', () => api.appointVice('u2'), 403); await throws('이전 회장은 운영진 부여 불가', () => api.setRole('u2', 'admin'), 403)
await throws('이전 회장은 LMS(공지) 차단(부여 안 됨)', () => api.boardList('notice'), 403)
await as('member2'); ok('새 회장은 모든 운영진 기능', (await api.users()).length > 0)
await api.appointVice('u2'); ok('새 회장이 부회장 임명', (await row('member2', 'u2')).post === 'vice')
await as('vice'); await throws('기존 부회장(u7)은 이제 직위 없음 → 운영진 부여 불가', () => api.setRole('u5', 'admin'), 403)
await as('member'); ok('새 부회장 u2', G.gradeKey(session.get()) === 'vice')

console.log('— 부회장에게 위임, 이전 회장은 부원으로 남기')
await as('member2')
await api.transferPresidency('u2', { term: 12, formerRole: 'member' })
const p2 = await row('member', 'u2'); ok('부회장 → 회장 승격(직위 교체)', p2.post === 'president' && p2.presidentTerm === 12 && p2.role === 'admin')
const o2 = (await api.users()).find((u) => u.id === 'u4'); ok('이전 회장 u4: 부원 + 11기 회장 직함', o2.role === 'member' && !o2.post && !o2.grants && G.honorTags(o2).join() === '11기 회장')
ok('부회장 자리는 비어 있음', !(await api.users()).some((u) => u.post === 'vice'))
await as('member2'); ok('u4 로그인: 부원으로 LMS 이용 + 직함 유지', (await api.studies()).length > 0 && G.honorTags(session.get()).includes('11기 회장'))
ok('회장은 항상 한 명', (await (async () => { await as('member'); return api.users() })()).filter((u) => u.post === 'president').length === 1)

console.log('— 기본 기수 자동 계산')
await as('member'); await api.transferPresidency('u1', { formerRole: 'member' })
const u1 = await row('admin', 'u1'); ok('기수 미입력 시 현재 기수+1', u1.presidentTerm === 13)
await as('admin'); ok('위임받은 admin 계정 = 회장', G.postLabel(session.get()) === '13기 회장')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
