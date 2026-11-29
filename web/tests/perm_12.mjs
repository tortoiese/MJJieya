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
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
await api.logout()
console.log('— 갤러리')
ok('비로그인 열람', (await api.galleryList()).length === 0)
await throws('비로그인 업로드', () => api.galleryAdd({ images: [IMG] }), 403)
await as('alumni'); await throws('졸업생 업로드 불가', () => api.galleryAdd({ images: [IMG] }), 403)
await as('member2'); const r = await api.galleryAdd({ images: [IMG, IMG, IMG, IMG, IMG], caption: '  MT\n사진 ' }); ok('여러 장 업로드', r.count === 5)
let g = await api.galleryList(); ok('5건·설명 정리·작성자 기록', g.length === 5 && g[0].caption === 'MT 사진' && g[0].author === '정하늘' && !!g[0].authorId)
await throws('빈 업로드', () => api.galleryAdd({ images: [] }), 400); await throws('11장', () => api.galleryAdd({ images: Array(11).fill(IMG) }), 400)
await throws('SVG', () => api.galleryAdd({ images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] }), 400); await throws('외부 URL', () => api.galleryAdd({ images: ['https://e.x/a.png'] }), 400)
await as('member'); await api.galleryAdd({ images: [IMG] }); await throws('남의 사진 삭제 불가', () => api.galleryDelete(g[0].id), 403)
const mine = (await api.galleryList()).find((x) => x.authorId !== g[0].authorId); await api.galleryDelete(mine.id); ok('본인 삭제', (await api.galleryList()).length === 5)
await as('admin'); await api.galleryDelete(g[0].id); ok('운영진은 남의 사진도 삭제', (await api.galleryList()).length === 4)
await throws('없는 사진', () => api.galleryDelete('zzz'), 404)
await as('president'); await api.galleryAdd({ images: [IMG], caption: 'x'.repeat(300) }); ok('설명 100자 제한', (await api.galleryList())[0].caption.length === 100)
await api.logout(); ok('비로그인도 보임', (await api.galleryList()).length === 5)

console.log('— 스터디 사진')
await as('admin'); const sl = await api.studies(); const st = sl[0]
const mentee = st.members.find((m) => m.role === 'mentee'); const mentor = st.members.find((m) => m.role === 'mentor')
ok('스터디에 photos 필드', Array.isArray(st.photos))
const stranger = ['member', 'member2', 'member3'].find((u) => true) // 아래에서 참여 여부로 판정
const users = await api.users(); const byId = (id) => users.find((u) => u.id === id)
const un = (id) => (id ? byId(id)?.username : null)
const outsider = users.find((u) => u.role === 'member' && !st.members.some((m) => m.userId === u.id))
await api.logout(); await throws('비로그인', () => api.studyPhotoAdd(st.id, { images: [IMG] }), 401)
if (outsider) { await api.login(outsider.username, 'member1234'); await throws('비참여자 업로드 불가', () => api.studyPhotoAdd(st.id, { images: [IMG] }), 403) } else console.log('  (outsider 없음)')
if (mentee?.userId) { await api.login(byId(mentee.userId).username, 'member1234'); await api.studyPhotoAdd(st.id, { images: [IMG, IMG], caption: '스터디' }); ok('멘티 업로드', (await api.study(st.id)).photos.length === 2) }
else console.log('  (mentee 계정 없음)')
await as('admin'); await api.studyPhotoAdd(st.id, { images: [IMG] }); ok('운영진 업로드', (await api.study(st.id)).photos.length === (mentee?.userId ? 3 : 1))
await throws('11장', () => api.studyPhotoAdd(st.id, { images: Array(11).fill(IMG) }), 400)
const ph = (await api.study(st.id)).photos; await api.studyPhotoDelete(st.id, ph[0].id); ok('운영진 삭제', (await api.study(st.id)).photos.length === ph.length - 1)
await throws('없는 사진', () => api.studyPhotoDelete(st.id, 'zzz'), 404)
if (outsider) { await api.login(outsider.username, 'member1234'); const p2 = (await api.study(st.id)).photos[0]; if (p2) await throws('비참여자 삭제 불가', () => api.studyPhotoDelete(st.id, p2.id), 403) }
await as('admin'); const mc = await api.studyMentorCandidates(); const ns = await api.studyCreate({ title: '사진 테스트 스터디', gen: 5, mentorId: mc.find((c) => c.name === '김명지').id })
await as('member2'); await throws('비참여 부원 업로드 불가', () => api.studyPhotoAdd(ns.id, { images: [IMG] }), 403)
await as('member'); await api.studyPhotoAdd(ns.id, { images: [IMG] }); const np = (await api.study(ns.id)).photos[0]; ok('멘토 업로드', !!np)
await as('member2'); await throws('비참여 부원 삭제 불가', () => api.studyPhotoDelete(ns.id, np.id), 403)
await as('alumni'); await throws('졸업생 열람 불가(스터디)', () => api.study(st.id), 403)
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
