// 워게임 설정. UI 와 (mock)API 가 같은 정의를 쓴다.
// 이 워게임은 "인스턴스 생성" 기능이 없다. 출제자가 직접 띄운 서버의 링크(또는 접속 정보)를 붙여 넣고,
// 참가자는 플래그만 제출한다. 플래그는 서버에 해시로만 저장하고 클라이언트에는 절대 내려주지 않는다.
export const WG_CATEGORIES = { web: '웹', pwn: '포너블', rev: '리버싱', crypto: '암호', forensics: '포렌식', misc: '기타' }
export const WG_DIFFICULTY = {
  easy: { label: '쉬움', tone: 'success', points: 100 },
  medium: { label: '보통', tone: 'warning', points: 250 },
  hard: { label: '어려움', tone: 'danger', points: 500 },
}
export const WG_POINTS = { min: 10, max: 1000 }
export const WG_MAX_LINKS = 3
export const WG_MAX_FILES = 5
// 오답 제한: 같은 문제에 대해 1분에 5회 (브루트포스 방지)
export const WG_RATE = { windowMs: 60_000, maxWrong: 5 }
