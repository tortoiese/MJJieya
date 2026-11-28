// 자료실·커리큘럼·과제가 공유하는 업로드 검증. 허용 목록 방식.
// 클라이언트 검증은 UX 용이며, 서버에서 확장자 + MIME + 매직바이트를 반드시 다시 검증해야 한다.
export const ALLOWED = ['pdf', 'pptx', 'md', 'zip', 'png', 'jpg', 'jpeg']
export const MAX = 20 * 1024 * 1024
export const ACCEPT = ALLOWED.map((e) => `.${e}`).join(',')

export function validateFile(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (!ALLOWED.includes(ext)) return `허용되지 않는 형식입니다 (${ALLOWED.join(', ')})`
  if (file.size > MAX) return '파일은 20MB 이하여야 합니다'
  return ''
}

// 사용자 입력 링크는 http(s) 만 허용한다. (javascript: 등 스킴을 통한 XSS 방지)
export function safeHttpUrl(u) {
  try {
    const x = new URL(String(u || '').trim())
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : ''
  } catch { return '' }
}
