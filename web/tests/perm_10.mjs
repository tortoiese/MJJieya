// 10차: 명예의 전당 등록·수정·삭제 (운영진 이상)
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api } = await import(B + 'lib/api.js')
await (await import(new URL('../src/lib/api.js', import.meta.url).href)).__testFounder()
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const rec = { year: 2026, event: '테스트 CTF', rank: '1위', team: 'MJSEC-T', members: ['김명지', '정하늘'], desc: '한 줄 설명', date: '2026.06.01', organizer: '주최측', place: '명지대', detail: '## 개요\n\n상세' }

console.log('— 열람은 누구나(비로그인 포함)')
await api.logout(); const l0 = await api.hof(); ok('목록 4건', l0.length === 4); ok('상세', (await api.hofGet('h1')).event === '교내 CTF'); ok('없는 기록은 null', (await api.hofGet('zzz')) === null)

console.log('— 운영진 미만은 등록·수정·삭제 불가')
await throws('비로그인 등록', () => api.hofSave(rec), 403)
for (const u of ['member3', 'member2', 'member', 'alumni']) { await as(u); await throws(`${u} 등록`, () => api.hofSave(rec), 403); await throws(`${u} 수정`, () => api.hofSave({ ...rec, id: 'h1' }), 403); await throws(`${u} 삭제`, () => api.hofDelete('h1'), 403) }
await api.logout(); ok('거부된 시도는 아무것도 바꾸지 않음', (await api.hof()).length === 4 && (await api.hofGet('h1')).event === '교내 CTF')

console.log('— 운영진 이상은 모두 가능 (운영진·부회장·회장·창립자)')
const made = {}
for (const u of ['admin', 'vice', 'president', 'founder']) {
  await as(u); const r = await api.hofSave({ ...rec, event: `${u} 등록` }); made[u] = r.id
  ok(`${u}: 등록`, (await api.hofGet(r.id)).event === `${u} 등록` && (await api.hofGet(r.id)).members.join() === '김명지,정하늘')
}
ok('새 기록이 목록에 포함(맨 앞)', (await api.hof())[0].id === made.founder && (await api.hof()).length === 8)
await as('vice'); await api.hofSave({ ...rec, id: made.admin, event: '부회장이 수정', rank: '대상' }); ok('다른 사람이 만든 기록도 수정', (await api.hofGet(made.admin)).event === '부회장이 수정' && (await api.hofGet(made.admin)).rank === '대상')
await as('admin'); await api.hofSave({ ...rec, id: 'h1', event: '교내 CTF(수정)', members: '김명지, 정하늘 ,오서준,\n한지우' }); const h1 = await api.hofGet('h1')
ok('기존(시드) 기록 수정 + 팀원 문자열 파싱(쉼표/줄바꿈/공백 정리)', h1.event === '교내 CTF(수정)' && h1.members.join() === '김명지,정하늘,오서준,한지우' && h1.id === 'h1')
await api.hofDelete(made.founder); ok('운영진: 삭제', (await api.hofGet(made.founder)) === null && (await api.hof()).length === 7)
await as('founder'); await api.hofDelete(made.admin); await as('president'); await api.hofDelete(made.vice); ok('창립자·회장도 삭제', (await api.hofGet(made.admin)) === null && (await api.hofGet(made.vice)) === null)

console.log('— 입력 검증')
await as('admin')
await throws('연도 형식', () => api.hofSave({ ...rec, year: 'abc' }), 400); await throws('연도 범위(1999)', () => api.hofSave({ ...rec, year: 1999 }), 400); await throws('연도 소수', () => api.hofSave({ ...rec, year: 2026.5 }), 400)
await throws('이름 짧음', () => api.hofSave({ ...rec, event: 'a' }), 400); await throws('순위 누락', () => api.hofSave({ ...rec, rank: '  ' }), 400)
await throws('팀원 21명', () => api.hofSave({ ...rec, members: Array.from({ length: 21 }, (_, i) => `팀원${i}`) }), 400); await throws('상세 10001자', () => api.hofSave({ ...rec, detail: 'a'.repeat(10001) }), 400)
await throws('없는 기록 수정 404', () => api.hofSave({ ...rec, id: 'zzz' }), 404); await throws('없는 기록 삭제 404', () => api.hofDelete('zzz'), 404)
const long = await api.hofSave({ ...rec, event: 'e'.repeat(200), desc: 'd'.repeat(500), team: 't'.repeat(100), place: 'p'.repeat(200) }); const lg = await api.hofGet(long.id)
ok('긴 문자열은 길이 제한으로 잘림', lg.event.length === 80 && lg.desc.length === 200 && lg.team.length === 40 && lg.place.length === 60)
const nl = await api.hofSave({ ...rec, event: '줄바꿈\n포함\t제목', rank: '1\n위' }); ok('한 줄 항목의 줄바꿈 제거', (await api.hofGet(nl.id)).event === '줄바꿈 포함 제목' && (await api.hofGet(nl.id)).rank === '1 위')
ok('검증에 실패한 기록은 저장되지 않음', !(await api.hof()).some((h) => h.event === 'a'))

console.log('— 필드 주입 차단')
const inj = await api.hofSave({ ...rec, event: '주입 테스트', authorId: 'u1', id: undefined, createdAt: '2000-01-01', isAdmin: true, __proto__: { x: 1 } }); const ij = await api.hofGet(inj.id)
ok('허용되지 않은 필드는 저장되지 않음', !('authorId' in ij) && !('createdAt' in ij) && !('isAdmin' in ij))
const idBefore = (await api.hof()).length; await api.hofSave({ ...rec, id: inj.id, event: '주입 테스트2' }); ok('수정은 id 를 유지하고 새로 만들지 않음', (await api.hof()).length === idBefore && (await api.hofGet(inj.id)).event === '주입 테스트2')

console.log('— 사진 첨부')
const ph = await api.hofSave({ ...rec, event: '사진 기록', images: [IMG, IMG] }); ok('사진 2장 저장', (await api.hofGet(ph.id)).images.length === 2)
await api.hofSave({ ...rec, id: ph.id, event: '사진 기록(수정)' }); ok('수정 시 images 생략 → 유지', (await api.hofGet(ph.id)).images.length === 2)
await api.hofSave({ ...rec, id: ph.id, images: [] }); ok('빈 배열이면 삭제', (await api.hofGet(ph.id)).images.length === 0)
await throws('4장 초과', () => api.hofSave({ ...rec, images: [IMG, IMG, IMG, IMG] }), 400); await throws('SVG 불가', () => api.hofSave({ ...rec, images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] }), 400); await throws('외부 URL 불가', () => api.hofSave({ ...rec, images: ['https://evil.example/a.png'] }), 400)
ok('사진 없는 새 기록은 images=[]', (await api.hofGet(nl.id)).images.length === 0)

console.log('— 기존 데이터 마이그레이션 / 위키 연동 무영향')
ok('기존 기록의 상세 필드 유지', (await api.hofGet('h2')).event === '전국 대학생 정보보호 경진대회' && (await api.hofGet('h3')).members.length === 3)
ok('위키 홈의 명예의 전당(정적 요약)은 그대로', (await api.wikiTree()).hof.length >= 1)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
