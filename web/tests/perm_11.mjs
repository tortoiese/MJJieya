// 11차: 소개(/about) 수정 — 회장·부회장·창립자만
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
const ok1 = { headline: '새 소개 문구입니다.', values: [{ title: '도전', desc: '두려워하지 않습니다.' }, { title: '협력', desc: '함께 성장합니다.' }], fields: ['웹', '리버싱'], body: '## 우리 이야기\n\n본문' }

console.log('— 열람은 누구나(비로그인 포함), 기본 내용 유지')
await api.logout(); const a0 = await api.aboutGet()
ok('기본 소개 문구/가치 3개/활동 분야 7개', a0.headline.includes('MJSEC') && a0.values.length === 3 && a0.values[0].title === '호기심' && a0.fields.length === 7 && a0.fields[0] === '웹 해킹' && a0.body === '' && a0.images.length === 0)

console.log('— 회장·부회장·창립자 외에는 수정 불가')
await throws('비로그인', () => api.aboutSave(ok1), 403)
for (const u of ['member3', 'member2', 'member', 'alumni', 'admin']) { await as(u); await throws(`${u}(${u === 'admin' ? '일반 운영진' : '일반'}) 수정 불가`, () => api.aboutSave(ok1), 403) }
await api.logout(); ok('거부된 시도는 아무것도 바꾸지 않음', (await api.aboutGet()).headline === a0.headline)

console.log('— 회장·부회장·창립자는 수정 가능')
await as('president'); await api.aboutSave(ok1); let a = await api.aboutGet()
ok('회장: 수정 + 수정자·시각 기록', a.headline === '새 소개 문구입니다.' && a.values.length === 2 && a.fields.join() === '웹,리버싱' && a.body.includes('우리 이야기') && a.updatedBy === '한회장' && !!a.updatedAt)
await as('vice'); await api.aboutSave({ ...ok1, headline: '부회장이 수정' }); ok('부회장: 수정', (await api.aboutGet()).headline === '부회장이 수정' && (await api.aboutGet()).updatedBy === '윤부회장')
await as('founder'); await api.aboutSave({ ...ok1, headline: '창립자가 수정' }); ok('창립자: 수정', (await api.aboutGet()).headline === '창립자가 수정')
await api.logout(); ok('수정 내용은 비로그인에게도 바로 반영', (await api.aboutGet()).headline === '창립자가 수정')

console.log('— 회장직 위임 후에는 새 회장만')
await as('president'); await api.transferPresidency('u4', { term: 11, formerRole: 'member' })
await throws('이전 회장은 수정 불가', () => api.aboutSave(ok1), 403)
await as('member2'); await api.aboutSave({ ...ok1, headline: '새 회장이 수정' }); ok('새 회장은 수정 가능', (await api.aboutGet()).headline === '새 회장이 수정')

console.log('— 입력 검증')
await as('vice')
await throws('소개 문구 비어 있음', () => api.aboutSave({ ...ok1, headline: '   ' }), 400); await throws('소개 문구 201자', () => api.aboutSave({ ...ok1, headline: 'a'.repeat(201) }), 400)
await throws('핵심 가치 0개', () => api.aboutSave({ ...ok1, values: [] }), 400); await throws('핵심 가치 제목만 빈 항목뿐', () => api.aboutSave({ ...ok1, values: [{ title: '', desc: 'x' }] }), 400)
await throws('핵심 가치 7개', () => api.aboutSave({ ...ok1, values: Array.from({ length: 7 }, (_, i) => ({ title: `v${i}`, desc: '' })) }), 400)
await throws('활동 분야 13개', () => api.aboutSave({ ...ok1, fields: Array.from({ length: 13 }, (_, i) => `f${i}`) }), 400); await throws('이야기 5001자', () => api.aboutSave({ ...ok1, body: 'a'.repeat(5001) }), 400)
await throws('사진 4장', () => api.aboutSave({ ...ok1, images: [IMG, IMG, IMG, IMG] }), 400); await throws('사진 SVG', () => api.aboutSave({ ...ok1, images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] }), 400); await throws('사진 외부 URL', () => api.aboutSave({ ...ok1, images: ['https://evil.example/a.png'] }), 400)
ok('검증 실패는 저장되지 않음', (await api.aboutGet()).headline === '새 회장이 수정')
await api.aboutSave({ ...ok1, headline: '  공백\n줄바꿈   정리  ', values: [{ title: '긴제목'.repeat(20), desc: 'd'.repeat(300) }, { title: '', desc: '무시됨' }], fields: '웹, 웹 ,\n포렌식,,  ' }); a = await api.aboutGet()
ok('한 줄 항목 정리·길이 제한·빈 가치 제거·분야 문자열 파싱', a.headline === '공백 줄바꿈 정리' && a.values.length === 1 && a.values[0].title.length === 20 && a.values[0].desc.length === 120 && a.fields.join() === '웹,웹,포렌식')
const x = await api.aboutSave({ ...ok1, updatedBy: '해커', updatedAt: '2000-01-01', isAdmin: true, extra: 'x' }); const b = await api.aboutGet()
ok('허용 필드만 저장(수정자·시각·임의 필드는 서버가 정함)', b.updatedBy === '윤부회장' && !b.updatedAt.startsWith('2000') && !('isAdmin' in b) && !('extra' in b))

console.log('— 사진')
await api.aboutSave({ ...ok1, images: [IMG, IMG] }); ok('사진 2장 저장', (await api.aboutGet()).images.length === 2)
await api.aboutSave({ ...ok1 }); ok('images 생략 → 기존 사진 유지', (await api.aboutGet()).images.length === 2)
await api.aboutSave({ ...ok1, images: [] }); ok('빈 배열 → 삭제', (await api.aboutGet()).images.length === 0)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
