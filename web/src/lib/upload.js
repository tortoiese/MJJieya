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

// 프로필 사진: JPG/PNG/WEBP 만(원본 5MB 이하). 정사각형으로 잘라 256px JPEG 로 다시 그려 저장한다
// (EXIF 위치정보 등 메타데이터가 제거되고 용량도 작아진다). SVG 는 허용하지 않는다.
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_SRC_MAX = 5 * 1024 * 1024
export function resizeProfilePhoto(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !PHOTO_TYPES.includes(file.type)) return reject(new Error('JPG·PNG·WEBP 이미지만 올릴 수 있습니다.'))
    if (file.size > PHOTO_SRC_MAX) return reject(new Error('사진은 5MB 이하여야 합니다.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const side = Math.min(img.width, img.height)
      const c = document.createElement('canvas'); c.width = c.height = size
      const g = c.getContext('2d')
      g.fillStyle = '#fff'; g.fillRect(0, 0, size, size)
      g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다.')) }
    img.src = url
  })
}
