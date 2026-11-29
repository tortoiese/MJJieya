// 9차: 위키 편집 범위(신입부원·졸업생=본인 문서만) + 계정↔위키 연동 + 프로필 조회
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
const OTHER = 'members/5th/성기원'   // 정적 위키의 다른 사람 문서
const save = (path, title, extra = {}) => api.wikiSave({ path, title, body: `## 개요\n\n수정 ${Math.random()}`, ...extra })
// u2 김명지=정회원 u4 정하늘=준회원 u5 오서준=신입부원 u3 박선배=졸업생 u1 admin

console.log('— 등급별 위키 편집 범위 (판정 함수)')
const u = (id) => (async () => { await as('admin'); return (await api.users()).find((x) => x.id === id) })()
ok('신입부원·졸업생 = 본인 문서만', G.wikiOwnOnly(await u('u5')) && G.wikiOwnOnly(await u('u3')))
ok('준회원·정회원·운영진 = 자유', !G.wikiOwnOnly(await u('u4')) && !G.wikiOwnOnly(await u('u2')) && !G.wikiOwnOnly(await u('u1')) && !G.wikiOwnOnly(await u('u6')) && !G.wikiOwnOnly(await u('u7')) && !G.wikiOwnOnly(await u('u8')))

console.log('— 신입부원(오서준): 본인 문서만')
await as('member3')
let acc = await api.wikiMyAccess(); ok('접근 정보: 본인 문서만 + 아직 문서 없음', acc.canEdit && acc.ownOnly && acc.ownPath === null)
await throws('남의 문서 편집 불가', () => save(OTHER, '성기원'), 403)
await throws('남의 이름으로 새 문서 불가', () => save('members/5th/타인문서', '타인문서', { isNew: true }), 403)
await throws('다른 이름으로 위장해 새 문서 불가(경로만 본인 이름)', () => save('members/5th/오서준', '다른이름', { isNew: true }), 400)
ok('실패한 시도는 아무것도 만들지 않음', (await api.wikiGet('members/5th/타인문서')) === null && (await api.wikiGet('members/5th/오서준')) === null)
ok('다른 사람 문서의 canEdit=false', (await api.wikiGet(OTHER)).canEdit === false)
await save('members/5th/오서준', '오서준', { isNew: true }); ok('본인 이름으로는 문서 생성 가능', (await api.wikiGet('members/5th/오서준')).title === '오서준')
acc = await api.wikiMyAccess(); ok('생성 후 내 문서 경로 연결', acc.ownPath === 'members/5th/오서준')
ok('내 문서 canEdit=true + 주인 계정 연결', (await api.wikiGet('members/5th/오서준')).canEdit === true && (await api.wikiGet('members/5th/오서준')).ownerId === 'u5')
await throws('본인 문서가 이미 있으면 추가 생성 불가', () => save('members/5th/오서준2', '오서준', { isNew: true }), 400)
await save('members/5th/오서준', '오서준'); ok('본인 문서 편집 가능', true)
await save('members/5th/오서준', '오서준', { images: ['data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='] }); ok('본인 문서에 사진 첨부', (await api.wikiGet('members/5th/오서준')).images.length === 1)
await throws('제목(이름)을 남의 이름으로 바꿀 수 없음', () => save('members/5th/오서준', '성기원'), 403)
await throws('삭제는 운영진만', () => api.wikiDelete('members/5th/오서준'), 403)

console.log('— 준회원(정하늘)·정회원(김명지): 자유롭게')
await as('member2'); acc = await api.wikiMyAccess(); ok('접근 정보: 자유', acc.canEdit && acc.ownOnly === false)
await save(OTHER, '성기원'); ok('준회원: 남의 문서 편집', true); await save('members/5th/자유문서', '자유문서', { isNew: true }); ok('준회원: 임의 새 문서', (await api.wikiGet('members/5th/자유문서')) !== null)
ok('canEdit=true', (await api.wikiGet(OTHER)).canEdit === true)
await as('member'); await save('members/5th/오서준', '오서준'); ok('정회원: 남의 문서 편집', true)
await as('admin'); await save(OTHER, '성기원'); ok('운영진: 자유', true); await as('president'); await save(OTHER, '성기원'); ok('회장: 자유', true)

console.log('— 등급이 바뀌면 즉시 반영')
await as('president'); await api.setGrade('u5', 'associate'); await as('member3')
await save(OTHER, '성기원'); ok('신입부원이 준회원이 되면 남의 문서도 편집', true)
await as('president'); await api.setGrade('u5', 'newbie'); await as('member3'); await throws('다시 신입부원이 되면 다시 제한', () => save(OTHER, '성기원'), 403)
await save('members/5th/오서준', '오서준'); ok('본인 문서는 계속 편집 가능', true)

console.log('— 졸업생: 권한을 부여받아도 본인 문서만')
await as('alumni'); await throws('위키 편집 미부여 → 불가', () => save('members/1st/박선배', '박선배', { isNew: true }), 403)
await as('admin'); await api.setGrants('u3', ['alumniWrite', 'wikiEdit'])
await as('alumni'); acc = await api.wikiMyAccess(); ok('부여 후: 본인 문서만', acc.canEdit && acc.ownOnly && acc.ownPath === null)
await throws('남의 문서 편집 불가', () => save(OTHER, '성기원'), 403); await throws('남의 이름 새 문서 불가', () => save('members/1st/누군가', '누군가', { isNew: true }), 403)
await save('members/3rd/박선배', '박선배', { isNew: true }); ok('본인 이름으로 생성 가능', (await api.wikiGet('members/3rd/박선배')).ownerId === 'u3')
await save('members/3rd/박선배', '박선배'); ok('본인 문서 편집', true)
await as('admin'); await api.setGrants('u3', ['alumniWrite']); await as('alumni'); await throws('권한 회수 → 본인 문서도 불가', () => save('members/3rd/박선배', '박선배'), 403)

console.log('— 입부 신청으로 가입한 신입부원: 자동 생성된 본인 문서 편집')
await api.logout()
const R = (await api.recruitInfo()).rounds.find((r) => r.status === 'open')
const A = { roundId: R.id, name: '연동신입', studentNo: '60270001', dept: '정보보호학과', phone: '010-0000-0000', motive: '열심히', username: 'linknew', password: 'abcd1234', consent: true, wikiConsent: true, wiki: { intro: '안녕하세요 연동 테스트입니다.', mbti: '', interests: '웹', region: '', likes: '', hobby: '', github: '' } }
const j = await api.recruitApply(A)
ok('가입 시 계정에 위키 경로 연결', (await api.wikiMyAccess()).ownPath === j.wikiPath)
await save(j.wikiPath, '연동신입'); ok('자동 생성된 본인 문서 편집', true); await throws('남의 문서는 불가', () => save(OTHER, '성기원'), 403)
ok('가입 취소/합격 전 연결: 위키 문서 주인=신청자', (await api.wikiGet(j.wikiPath)).ownerId === j.user.id)

console.log('— 프로필 조회 (모달용)')
await api.logout(); await throws('비로그인 불가(401)', () => api.profileGet('u2'), 401)
await as('member')
const pf = await api.profileGet(j.user.id)
ok('이름/기수/등급/학과/위키 경로/소개 요약', pf.name === '연동신입' && pf.gen === R.gen && pf.role === 'member' && pf.dept === '정보보호학과' && pf.wikiPath === j.wikiPath && pf.intro.startsWith('수정')) // 앞에서 본문을 직접 고쳤으므로 최신 '개요' 가 요약됨
ok('등급 계산에 필요한 값 포함', G.gradeKey(pf) === 'newbie' && G.postLabel(pf) === '신입부원')
ok('학번·아이디·연락처·비밀번호는 내려주지 않음', !['studentNo', 'username', 'phone', 'password', 'pwHash', 'grants'].some((k) => k in pf) && !JSON.stringify(pf).includes('60270001') && !JSON.stringify(pf).includes('linknew'))
const none = await api.profileGet('u2'); ok('위키 문서가 없는 계정은 wikiPath=null, intro 빈 값', none.wikiPath === null && none.intro === '')
await as('member3'); await api.updateProfile({ bio: '한줄소개입니다', github: 'octo-cat' }); await as('member')
const p5 = await api.profileGet('u5'); ok('한줄소개·GitHub·본인 위키 연결', p5.bio === '한줄소개입니다' && p5.github === 'https://github.com/octo-cat' && p5.wikiPath === 'members/5th/오서준')
const adm = await api.profileGet('u6'); ok('회장 프로필: 직위·기수 직함 정보', G.postLabel(adm) === '10기 회장')
await throws('없는 사용자 404', () => api.profileGet('zzz'), 404)
await as('alumni'); ok('졸업생(LMS 미부여)도 프로필 조회는 가능(공개 위키 수준 정보)', (await api.profileGet('u2')).name === '김명지')
console.log('— 대기/거절 계정은 조회 불가')
await api.logout()
const r45 = (await (async () => { await as('president'); return api.recruitRoundSave({ gen: 4.5, title: '4.5기 심사', desc: '', start: '2000-01-01', end: '2099-01-01', instant: false }) })())
await api.logout(); await api.recruitApply({ ...A, roundId: r45.id, name: '대기자', studentNo: '60270002', username: 'waiter1' })
await as('admin'); const uid = (await api.applications()).find((a) => a.username === 'waiter1').userId
await throws('대기 중인 계정 프로필 조회 불가(404)', () => api.profileGet(uid), 404)
const wa = (await api.applications()).find((a) => a.username === 'waiter1'); await api.setApplication(wa.id, 'pass')
ok('합격 후에는 조회 가능 + 위키 연결', (await api.profileGet(uid)).wikiPath === 'members/4-5th/대기자')
await api.login('waiter1', 'abcd1234'); ok('합격 후 본인 문서 편집(신입부원)', await save('members/4-5th/대기자', '대기자').then(() => true))
await api.logout(); ok('위키 열람은 비로그인도 가능, 편집 정보는 없음', (await api.wikiGet('members/4-5th/대기자')).canEdit === undefined)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
