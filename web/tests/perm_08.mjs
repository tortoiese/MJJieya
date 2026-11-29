// 8차: 게시판(공지/자유/선배글)·프로젝트 보고서·위키 사진 첨부 + 저장 공간 초과 처리
const store = {}
let failNext = null
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { if (failNext) { const e = failNext; failNext = null; throw e } store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api } = await import(B + 'lib/api.js')
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const PW = { admin: 'admin1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const PNG = 'data:image/png;base64,iVBORw0KGgo='
const WEBP = 'data:image/webp;base64,UklGRhoAAABXRUJQ'
const first = async (board, q) => (await api.boardList(board, { q })).items[0]

console.log('— 자유게시판 사진')
await as('member')
await api.boardSave('free', { title: '사진글', body: '본문', images: [IMG, PNG, WEBP] }, 'any')
let p = await first('free', '사진글')
ok('JPG·PNG·WEBP 3장 저장', p.images.length === 3 && p.images[1] === PNG)
ok('상세/목록에 사진 포함', (await api.boardGet('free', p.id, { view: false })).images.length === 3)
ok('사진 없는 새 글은 images=[]', (await (async () => { await api.boardSave('free', { title: '텍스트글', body: 'b' }, 'any'); return first('free', '텍스트글') })()).images.length === 0)
await throws('4장 초과', () => api.boardSave('free', { title: 'x', body: 'b', images: [IMG, IMG, IMG, IMG] }, 'any'), 400)
await throws('SVG 불가', () => api.boardSave('free', { title: 'x', body: 'b', images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] }, 'any'), 400)
await throws('외부 URL 불가', () => api.boardSave('free', { title: 'x', body: 'b', images: ['https://evil.example/a.jpg'] }, 'any'), 400)
await throws('javascript: 불가', () => api.boardSave('free', { title: 'x', body: 'b', images: ['javascript:alert(1)'] }, 'any'), 400)
await throws('data:text/html 불가', () => api.boardSave('free', { title: 'x', body: 'b', images: ['data:text/html;base64,PHNjcmlwdD4='] }, 'any'), 400)
await throws('문자열이 아닌 값', () => api.boardSave('free', { title: 'x', body: 'b', images: [{ src: IMG }] }, 'any'), 400)
await throws('너무 큰 사진(장당 200000자 초과)', () => api.boardSave('free', { title: 'x', body: 'b', images: ['data:image/jpeg;base64,' + 'A'.repeat(200001)] }, 'any'), 400)
await throws('images 가 배열이 아니면 빈 목록 취급이 아니라 안전하게 처리', async () => { await api.boardSave('free', { title: '문자열images', body: 'b', images: 'abc' }, 'any'); const q = await first('free', '문자열images'); if (q.images.length !== 0) throw Object.assign(new Error('x'), { status: 999 }); throw Object.assign(new Error('ok'), { status: 400 }) }, 400)
ok('검증 실패한 글은 저장되지 않음', !(await first('free', 'x')))

console.log('— 수정 시 사진 유지/교체/삭제')
await api.boardSave('free', { id: p.id, title: '사진글(수정)', body: '본문2' }, 'any'); ok('images 를 보내지 않으면 기존 사진 유지', (await api.boardGet('free', p.id, { view: false })).images.length === 3)
await api.boardSave('free', { id: p.id, title: '사진글(수정)', body: '본문2', images: [WEBP] }, 'any'); ok('images 를 보내면 교체', (await api.boardGet('free', p.id, { view: false })).images.join() === WEBP)
await api.boardSave('free', { id: p.id, title: '사진글(수정)', body: '본문2', images: [] }, 'any'); ok('빈 배열이면 사진 삭제', (await api.boardGet('free', p.id, { view: false })).images.length === 0)
await api.boardSave('free', { id: p.id, title: '사진글(수정)', body: '본문2', images: [IMG] }, 'any')
await as('member2'); await throws('남의 글의 사진은 바꿀 수 없음', () => api.boardSave('free', { id: p.id, title: 'x', body: 'b', images: [] }, 'any'), 403)
ok('남의 시도 후에도 사진 그대로', (await api.boardGet('free', p.id, { view: false })).images.length === 1)
await as('member'); await api.boardDelete('free', p.id); ok('글 삭제 시 사진도 함께 사라짐', !(await first('free', '사진글')))

console.log('— 공지 / 선배의 한마디 사진')
await as('admin'); await api.boardSave('notice', { title: '사진 공지', body: '본문', images: [IMG, PNG] }, 'admin'); ok('공지에 사진', (await first('notice', '사진 공지')).images.length === 2)
await api.boardSave('alumni', { title: '운영진 선배글', body: '본문', images: [IMG] }, 'alumni'); ok('선배글(운영진 작성)에 사진', (await first('alumni', '운영진 선배글')).images.length === 1)
await as('alumni'); await api.boardSave('alumni', { title: '졸업생 사진글', body: '본문', images: [PNG], org: '회사' }, 'alumni')
await as('admin'); ok('졸업생(작성 권한)도 사진 첨부, 승인 대기 유지', (await first('alumni', '졸업생 사진글')).images.length === 1 && (await first('alumni', '졸업생 사진글')).status === 'pending')
await as('member'); await throws('권한 없는 사람은 사진만 붙여도 작성 불가', () => api.boardSave('notice', { title: 'x', body: 'b', images: [IMG] }, 'admin'), 403)

console.log('— 프로젝트 주간 보고서 사진 (pj1: member=PM)')
await as('member')
const rep = { projectId: 'pj1', week: 4, title: '사진 보고서', summary: '요약', checklist: [{ text: '할 일', done: false }], body: '본문', percent: 30, status: 'onTrack' }
await api.progressSave({ ...rep, images: [IMG, PNG] })
let post = (await api.progressList('pj1')).find((x) => x.title === '사진 보고서')
ok('보고서에 사진 저장', post.images.length === 2 && (await api.progressGet(post.id)).images.length === 2)
await api.progressSave({ ...rep, id: post.id, title: '사진 보고서(수정)' }); ok('수정 시 images 생략 → 유지', (await api.progressGet(post.id)).images.length === 2)
await api.progressSave({ ...rep, id: post.id, images: [WEBP] }); ok('교체', (await api.progressGet(post.id)).images.join() === WEBP)
await api.progressSave({ ...rep, id: post.id, images: [] }); ok('삭제', (await api.progressGet(post.id)).images.length === 0)
await throws('보고서 사진 4장 초과', () => api.progressSave({ ...rep, images: [IMG, IMG, IMG, IMG] }), 400); await throws('보고서 SVG 불가', () => api.progressSave({ ...rep, images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] }), 400)
await api.progressSave({ ...rep, title: '사진 없는 보고서' }); ok('사진 없는 새 보고서는 images=[]', (await api.progressList('pj1')).find((x) => x.title === '사진 없는 보고서').images.length === 0)
await as('member3'); await api.progressSave({ ...rep, title: '팀원 보고서', images: [IMG] }); ok('팀원도 사진 첨부', (await api.progressList('pj1')).find((x) => x.title === '팀원 보고서').images.length === 1)
await as('alumni'); await throws('졸업생(미부여)은 보고서 접근 불가', () => api.progressSave({ ...rep, images: [IMG] }), 403)

console.log('— 위키 문서 사진')
await as('member')
await api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: '## 개요\n\n사진 있음', isNew: true, images: [IMG, PNG] }); ok('새 위키 문서에 사진', (await api.wikiGet('members/5th/사진프로필')).images.length === 2)
await api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: '## 개요\n\n본문만 수정' }); ok('본문만 수정하면 사진 유지', (await api.wikiGet('members/5th/사진프로필')).images.length === 2)
await api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: 'b', images: [WEBP] }); ok('교체', (await api.wikiGet('members/5th/사진프로필')).images.join() === WEBP)
await api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: 'b', images: [] }); ok('삭제', !(await api.wikiGet('members/5th/사진프로필')).images)
await throws('위키 사진 4장 초과', () => api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: 'b', images: [IMG, IMG, IMG, IMG] }), 400); await throws('위키 외부 URL 불가', () => api.wikiSave({ path: 'members/5th/사진프로필', title: '사진프로필', body: 'b', images: ['https://evil.example/x.png'] }), 400)
await api.wikiSave({ path: 'members/5th/성기원', title: '성기원', body: '## 개요\n\n기존 문서 수정' }); ok('기존(정적) 문서 수정은 사진 없이도 동작', !(await api.wikiGet('members/5th/성기원')).images)
await api.logout(); ok('비로그인도 위키 사진 열람(공개)', (await api.wikiGet('members/5th/사진프로필')) !== null)

console.log('— 저장 공간 초과: 화면에만 남지 않도록 롤백')
await as('member')
const before = (await api.boardList('free')).total
const quota = new Error('quota'); quota.name = 'QuotaExceededError'; failNext = quota
await throws('용량 초과 → 507 + 안내', () => api.boardSave('free', { title: '용량 초과 글', body: 'b', images: [IMG] }, 'any'), 507)
ok('실패한 글은 목록에 남지 않음(마지막 저장 상태로 복구)', (await api.boardList('free')).total === before && !(await first('free', '용량 초과 글')))
await api.boardSave('free', { title: '복구 후 글', body: 'b', images: [IMG] }, 'any'); ok('복구 후 정상 저장', (await api.boardList('free')).total === before + 1)
const sec = new Error('denied'); sec.name = 'SecurityError'; failNext = sec
await api.boardSave('free', { title: '저장소 접근 불가 환경', body: 'b' }, 'any'); ok('용량 초과 외의 저장 오류는 기존처럼 무시(메모리 유지)', !!(await first('free', '저장소 접근 불가 환경')))
failNext = quota
await throws('프로젝트 보고서도 같은 처리', () => api.progressSave({ projectId: 'pj1', week: 9, title: '용량 초과 보고서', summary: '', checklist: [], body: '', percent: 1, status: 'onTrack', images: [IMG] }), 507)
ok('보고서도 롤백', !(await api.progressList('pj1')).some((x) => x.title === '용량 초과 보고서'))

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
