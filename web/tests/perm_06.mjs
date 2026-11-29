// 6차: 계정별 등급 부여 범위(창립자·회장 / 부회장 / 운영진) + 창립자
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api, session } = await import(B + 'lib/api.js')
await (await import(new URL('../src/lib/api.js', import.meta.url).href)).__testFounder()
const G = await import(B + 'config/grade.js')
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const row = async (viewer, id) => { await as(viewer); return (await api.users()).find((u) => u.id === id) }
const gk = (u, at) => G.gradeKey(u, at)
const same = (a, b) => [...a].sort().join() === [...b].sort().join()
// u2=김명지(정회원) u3=박선배(졸업생) u4=정하늘(준회원) u5=오서준(신입) u1=admin u6=회장 u7=부회장 u8=창립자

console.log('— 창립자 등급')
const fo = await as('founder')
ok('창립자 등급/표기', gk(fo) === 'founder' && G.postLabel(fo) === '창립자' && fo.role === 'admin')
ok('창립자는 회장과 동등(isTop/isLeader, 계급 3)', G.isTop(fo) && G.isLeader(fo) && G.rankOf(fo) === 3 && G.rankOf(await as('president')) === 3)
ok('창립자도 운영진 기능 사용', (await (async () => { await as('founder'); return api.users() })()).length > 0)

console.log('— 계정별 부여 가능 등급 (assignableGrades)')
const A = async (u) => G.assignableGrades(await as(u))
ok('창립자: 전부(창립자·회장 포함)', same(await A('founder'), ['founder', 'president', 'vice', 'admin', 'regular', 'associate', 'newbie', 'alumni']))
ok('회장: 부회장·운영진·정회원·준회원·신입부원·졸업생 + 회장(위임)', same(await A('president'), ['president', 'vice', 'admin', 'regular', 'associate', 'newbie', 'alumni']))
ok('부회장: 운영진·정회원·준회원·신입부원·졸업생', same(await A('vice'), ['admin', 'regular', 'associate', 'newbie', 'alumni']))
ok('운영진: 정회원·준회원·신입부원·졸업생', same(await A('admin'), ['regular', 'associate', 'newbie', 'alumni']))
ok('부원/졸업생: 없음', (await A('member')).length === 0 && (await A('alumni')).length === 0)

console.log('— 회장 계정으로 전부 부여 (대상: 오서준 u5)')
await as('president')
for (const k of ['vice', 'admin', 'regular', 'associate', 'newbie', 'alumni']) {
  await api.setGrade('u5', k); const u = await row('president', 'u5')
  ok(`회장 → ${k}`, gk(u) === (k === 'vice' ? 'vice' : k === 'admin' ? 'admin' : k) )
}
await as('president'); await api.setGrade('u5', 'vice'); await api.setGrade('u5', 'admin')
ok('부회장 → 운영진으로 내리면 부회장 자리 비움', !(await api.users()).some((u) => u.post === 'vice' && u.id === 'u5'))
await throws('회장은 창립자 부여 불가', () => api.setGrade('u5', 'founder'), 403)
await throws('회장은 setGrade 로 회장 지정 불가(위임 절차)', () => api.setGrade('u5', 'president'), 400)
await throws('회장은 창립자 계정 변경 불가', () => api.setGrade('u8', 'admin'), 403)
await throws('회장은 자신 변경 불가', () => api.setGrade('u6', 'alumni'), 400)
await throws('잘못된 등급', () => api.setGrade('u5', 'god'), 400); await throws("'member' 직접 지정 불가", () => api.setGrade('u5', 'member'), 400)
await throws('없는 사용자', () => api.setGrade('zzz', 'regular'), 404)
await api.setGrade('u5', 'newbie')
await api.setGrade('u7', 'vice')   // 부회장은 한 명이라 u5 임명 때 비었던 자리를 원래대로
ok('부회장은 항상 한 명', (await api.users()).filter((u) => u.post === 'vice').length === 1)

console.log('— 부회장 계정 (u7)')
await as('vice')
for (const k of ['admin', 'regular', 'associate', 'newbie', 'alumni']) { await api.setGrade('u5', k); ok(`부회장 → ${k}`, gk(await row('vice', 'u5')) === k) }
await api.setGrade('u5', 'newbie')
await throws('부회장은 부회장 부여 불가', () => api.setGrade('u5', 'vice'), 403)
await throws('부회장은 회장 지정 불가', () => api.setGrade('u5', 'president'), 400); await throws('부회장은 창립자 부여 불가', () => api.setGrade('u5', 'founder'), 403)
await throws('부회장은 회장 변경 불가', () => api.setGrade('u6', 'admin'), 403); await throws('부회장은 창립자 변경 불가', () => api.setGrade('u8', 'admin'), 403)
await throws('부회장 본인 변경 불가', () => api.setGrade('u7', 'admin'), 400)
await api.setGrade('u1', 'regular'); ok('부회장은 일반 운영진을 정회원으로 내릴 수 있음', gk(await row('vice', 'u1')) === 'regular')
await as('president'); await api.setGrade('u1', 'admin')   // 복구
await throws('부회장은 부회장 임명 불가', async () => { await as('vice'); return api.appointVice('u5') }, 403)

console.log('— 운영진 계정 (u1): 정회원·준회원·신입부원·졸업생으로의 변경만')
await as('admin')
for (const k of ['regular', 'associate', 'newbie', 'alumni']) { await api.setGrade('u5', k); ok(`운영진 → ${k}`, gk(await row('admin', 'u5')) === k) }
await api.setGrade('u5', 'regular'); await api.setGrade('u5', 'newbie')
await throws('운영진은 운영진 부여 불가', () => api.setGrade('u5', 'admin'), 403); await throws('운영진은 부회장 부여 불가', () => api.setGrade('u5', 'vice'), 403)
await throws('운영진은 회장 지정 불가', () => api.setGrade('u5', 'president'), 400); await throws('운영진은 창립자 부여 불가', () => api.setGrade('u5', 'founder'), 403)
await throws('운영진은 부회장 변경 불가', () => api.setGrade('u7', 'regular'), 403); await throws('운영진은 회장 변경 불가', () => api.setGrade('u6', 'regular'), 403); await throws('운영진은 창립자 변경 불가', () => api.setGrade('u8', 'regular'), 403)
await as('president'); await api.setGrade('u2', 'admin'); await as('admin')
await throws('운영진은 다른 운영진 변경 불가(같은 계급)', () => api.setGrade('u2', 'regular'), 403)
await as('president'); await api.setGrade('u2', 'regular')
await as('member'); await throws('부원은 부여 불가', () => api.setGrade('u5', 'regular'), 403)
await as('alumni'); await throws('졸업생은 부여 불가', () => api.setGrade('u5', 'regular'), 403)
await api.logout(); await throws('비로그인 불가', () => api.setGrade('u5', 'regular'), 403)

console.log('— 정회원/준회원/신입부원 직접 지정 (가입일은 그대로, 이후 학기에 승급)')
await as('president')
const j0 = (await row('president', 'u5')).joinedAt
await api.setGrade('u5', 'regular'); let u5 = await row('president', 'u5')
ok('정회원 지정, 가입일 불변', gk(u5) === 'regular' && u5.joinedAt === j0 && u5.gradeSet.n === 3)
await api.setGrade('u5', 'newbie'); u5 = await row('president', 'u5')
const nextSem = new Date(); nextSem.setMonth(nextSem.getMonth() + 6); const sem2 = new Date(); sem2.setMonth(sem2.getMonth() + 12)
ok('신입부원 지정 → 다음 학기 준회원 → 그다음 정회원', gk(u5) === 'newbie' && gk(u5, nextSem) === 'associate' && gk(u5, sem2) === 'regular')
await api.setGrade('u5', 'associate'); u5 = await row('president', 'u5'); ok('준회원 지정 → 다음 학기 정회원', gk(u5) === 'associate' && gk(u5, nextSem) === 'regular')
await api.setRole('u5', 'member'); u5 = await row('president', 'u5'); ok("setRole('member') = 가입 학기 기준 자동 등급으로 복귀", !u5.gradeSet && gk(u5) === 'regular' === false || !u5.gradeSet)
await api.setGrade('u5', 'alumni'); await api.setGrade('u5', 'regular'); u5 = await row('president', 'u5'); ok('졸업생 → 정회원 복귀 시 grants 제거', u5.role === 'member' && !u5.grants && gk(u5) === 'regular')
await api.setGrade('u5', 'newbie')
await as('member3'); ok('지정 직후 반영 + LMS 접근', gk(session.get()) === 'newbie' && (await api.studies()).length > 0)

console.log('— 창립자: 회장과 동등한 권한')
await as('founder')
for (const k of ['vice', 'admin', 'regular', 'associate', 'newbie', 'alumni']) { await api.setGrade('u5', k); ok(`창립자 → ${k}`, gk(await row('founder', 'u5')) === k) }
await api.setGrade('u5', 'admin')
await api.appointVice('u2'); ok('창립자: 부회장 임명', (await row('founder', 'u2')).post === 'vice')
await api.appointVice(null); ok('창립자: 부회장 해임', !(await api.users()).some((u) => u.post === 'vice'))
await api.setGrants('u3', ['alumniWrite', 'notice']); ok('창립자: 졸업생 권한 부여(운영진 기능)', (await row('founder', 'u3')).grants.includes('notice'))
await throws('창립자도 회장은 setGrade 로 못 바꿈(같은 계급)', () => api.setGrade('u6', 'admin'), 403)
await throws('창립자 본인 변경 불가', () => api.setGrade('u8', 'admin'), 400)
console.log('— 창립자: 회장 지정/교체')
await throws('기존 회장 신분 누락', () => api.transferPresidency('u4', { term: 11 }), 400)
await throws('창립자는 창립자를 회장으로 못 지정', async () => { await api.setGrade('u5', 'founder'); return api.transferPresidency('u5', { term: 11, formerRole: 'alumni' }) }, 400)
await throws('현재 회장을 다시 지정 불가', () => api.transferPresidency('u6', { term: 11, formerRole: 'alumni' }), 400)
await api.transferPresidency('u4', { formerRole: 'alumni' })
const np = await row('founder', 'u4'), op = await row('founder', 'u6'), fo2 = await row('founder', 'u8')
ok('새 회장 u4 = 11기 회장(기본: 현재+1)', np.post === 'president' && np.presidentTerm === 11 && G.postLabel(np) === '11기 회장')
ok('기존 회장 u6 = 졸업생 + 10기 회장 직함', op.role === 'alumni' && !op.post && G.honorTags(op).join() === '10기 회장')
ok('창립자는 그대로 창립자', fo2.post === 'founder' && fo2.role === 'admin')
await as('president'); await throws('이전 회장은 관리 기능 불가', () => api.users(), 403)

console.log('— 창립자 지정은 창립자만, 회수 불가')
const nf = await row('founder', 'u5'); ok('u5 는 창립자가 됨(위에서 부여)', nf.post === 'founder' && gk(nf) === 'founder')
await as('member3'); ok('새 창립자 로그인 = 창립자 + 관리 기능', gk(session.get()) === 'founder' && (await api.users()).length > 0)
await as('founder'); await throws('창립자는 다른 창립자 변경 불가', () => api.setGrade('u5', 'admin'), 403)
await as('member2'); await throws('회장은 창립자 변경 불가', () => api.setGrade('u5', 'admin'), 403)
await as('founder'); await throws('창립자는 부원이 아닌 사람에게만...: 이미 창립자에게 재지정은 403', () => api.setGrade('u5', 'founder'), 403)
await as('member3'); await api.setGrade('u2', 'founder'); ok('창립자가 다른 사람을 창립자로 지정', (await row('member3', 'u2')).post === 'founder')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
