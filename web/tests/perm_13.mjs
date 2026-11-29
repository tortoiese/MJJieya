const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api } = await import(B + 'lib/api.js')
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : (fail++, console.log('  FAIL:', n)) }
const throws = async (n, fn, st) => { try { await fn(); fail++; console.log('  FAIL (no error):', n) } catch (e) { (st ? e.status === st : true) ? pass++ : (fail++, console.log('  FAIL status', n, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
await as('member')
const L = async (category) => (await api.boardList('notice', { size: 50, filter: { category } })).items
ok('동아리 공지 4건(기존 글은 club 으로 이전)', (await L('club')).length === 4 && (await L('club')).every((n) => n.category === 'club'))
ok('CTF 1건', (await L('ctf')).length === 1); ok('채용 1건·부트캠프 1건(예시)', (await L('job')).length === 1 && (await L('bootcamp')).length === 1)
ok('필터 없으면 전체 7건', (await L()).length === 7)
await throws('부원은 작성 불가', () => api.boardSave('notice', { title: 't', body: 'b', category: 'job' }, 'admin'))
await as('admin')
await api.boardSave('notice', { title: '채용 A', body: '본문', category: 'job', org: '  회사\nA ', deadline: '2026-12-31', link: 'https://example.com/jobs/1' }, 'admin')
let j = (await L('job'))[0]; ok('채용 저장: 기관·마감·링크', j.title === '채용 A' && j.org === '회사 A' && j.deadline === '2026-12-31' && j.link === 'https://example.com/jobs/1' && j.category === 'job')
await throws('javascript: 링크 거부', () => api.boardSave('notice', { title: 'x', body: 'b', category: 'job', link: 'javascript:alert(1)' }, 'admin'), 400)
await throws('마감일 형식', () => api.boardSave('notice', { title: 'x', body: 'b', category: 'bootcamp', deadline: '내일' }, 'admin'), 400)
await api.boardSave('notice', { title: '그냥 공지', body: 'b', category: 'club', org: '회사', link: 'https://x.y', deadline: '2026-01-01' }, 'admin')
const c = (await L('club')).find((n) => n.title === '그냥 공지'); ok('동아리 공지는 기관·링크·마감 비움', c.org === '' && c.link === '' && c.deadline === '')
await api.boardSave('notice', { title: '이상한 분류', body: 'b', category: 'hack' }, 'admin'); ok('알 수 없는 분류는 club', (await L('club')).some((n) => n.title === '이상한 분류'))
await api.boardSave('notice', { id: j.id, title: '채용 A(수정)', body: 'b', category: 'bootcamp', org: 'X' }, 'admin'); ok('분류 수정', (await L('bootcamp')).some((n) => n.id === j.id) && !(await L('job')).some((n) => n.id === j.id))
await api.boardDelete('notice', j.id); ok('삭제', !(await L()).some((n) => n.id === j.id))
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
