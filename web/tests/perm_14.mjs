const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api } = await import(B + 'lib/api.js')
await (await import(new URL('../src/lib/api.js', import.meta.url).href)).__testFounder()
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : (fail++, console.log('  FAIL:', n)) }
const throws = async (n, fn, st) => { try { await fn(); fail++; console.log('  FAIL (no error):', n) } catch (e) { (st ? e.status === st : true) ? pass++ : (fail++, console.log('  FAIL status', n, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const ids = { admin: 'u1', member: 'u2', alumni: 'u3', member2: 'u4', member3: 'u5', president: 'u6', vice: 'u7', founder: 'u8' }
console.log('— 일반 부원·졸업생은 추방 불가')
for (const u of ['member', 'member2', 'alumni']) { await as(u); await throws(`${u} 추방 시도`, () => api.expelUser('u5', '사유 있음'), 403) }
await api.logout(); await throws('비로그인', () => api.expelUser('u5', '사유 있음'), 403).catch(() => {})
console.log('— 운영진: 부원·졸업생만')
await as('admin')
await throws('사유 없음', () => api.expelUser('u5', ''), 400)
await throws('자기 자신', () => api.expelUser('u1', '사유 있음'))
for (const t of ['vice', 'president', 'founder']) await throws(`운영진이 ${t} 추방 불가`, () => api.expelUser(ids[t], '사유 있음'), 403)
await api.expelUser('u5', '규정 위반'); ok('운영진이 부원 추방', true)
await api.logout(); await throws('추방된 계정 로그인 불가', () => api.login('member3', 'member1234'), 403)
await as('admin'); await api.expelUser('u3', '활동 부적절'); ok('운영진이 졸업생 추방', (await api.expelledList()).length === 2)
ok('목록(users)에서 빠짐', !(await api.users()).some((u) => u.id === 'u5' || u.id === 'u3'))
await throws('추방된 계정은 등급 변경 불가', () => api.setGrade('u5', 'regular'), 404)
await throws('이미 추방된 계정 재추방 404', () => api.expelUser('u5', '사유 있음'), 404)
await throws('운영진은 추방 취소 불가', () => api.reinstateUser('u5'), 403)
console.log('— 부회장: 운영진까지')
await as('president'); await api.setGrade('u2', 'admin'); await as('vice')
await throws('부회장이 회장 추방 불가', () => api.expelUser('u6', '사유 있음'), 403); await throws('부회장이 창립자 추방 불가', () => api.expelUser('u8', '사유 있음'), 403)
await api.expelUser('u2', '운영진 추방 테스트'); ok('부회장이 운영진 추방', (await api.expelledList()).some((u) => u.id === 'u2'))
await api.expelUser('u1', '운영진 추방 2'); ok('부회장이 다른 운영진도 추방', (await api.expelledList()).some((u) => u.id === 'u1'))
await api.logout(); await throws('추방된 운영진 로그인 불가', () => api.login('admin', 'admin1234'), 403)
console.log('— 추방 즉시 세션 무효·참여 해제')
await as('member2'); ok('추방 전엔 접근', !!(await api.studies())); await as('president'); await api.expelUser('u4', '세션 테스트')
store['mjsec.session.v1'] = JSON.stringify({ id: 'u4' }) // 추방 전에 발급된 세션
await throws('이미 로그인된 세션도 즉시 차단', () => api.studies(), 401)
const sts = (await (async () => { await as('president'); return api.studies() })()); ok('스터디 멤버십 해제', sts.every((s) => !s.members.some((m) => m.userId === 'u4')))
console.log('— 회장·창립자 / 복권')
await as('president'); await throws('회장이 창립자 추방 불가', () => api.expelUser('u8', '사유 있음'), 403); await throws('회장 자기 자신', () => api.expelUser('u6', '사유 있음'))
await api.expelUser('u7', '부회장 추방'); ok('회장이 부회장 추방', true)
await api.reinstateUser('u7'); ok('복권', true); await api.logout(); await api.login('vice', 'vice1234'); const me = await api.refreshMe(); ok('복권 후 부원 로그인(직책 복구 안 됨)', me.role === 'member' && !me.post)
await as('founder'); await throws('창립자도 회장은 추방 불가(동급)', () => api.expelUser('u6', '사유 있음'), 403)
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
