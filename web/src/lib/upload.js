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

// 게시글 사진: 긴 변 960px 이하 JPEG 로 다시 그려 저장 (EXIF 제거 + 용량 축소). 장당 문자 수(POST_IMG_CHARS) 이하가 될 때까지 품질/크기를 낮춘다.
// ※ 데모는 localStorage(약 5MB)에 저장하므로 작게 줄이고 장수를 제한한다. 실서버에서는 파일(객체) 저장소에 올리고 URL 만 저장한다.
// 스터디 대표 이미지: 16:9 로 잘라 640x360 JPEG 한 장으로 다시 그려 저장한다(EXIF 제거·용량 축소).
export function resizeCover(file) {
  return new Promise((resolve, reject) => {
    if (!file || !PHOTO_TYPES.includes(file.type)) return reject(new Error('JPG·PNG·WEBP 이미지만 올릴 수 있습니다.'))
    if (file.size > PHOTO_SRC_MAX * 2) return reject(new Error('이미지는 10MB 이하여야 합니다.'))
    const url = URL.createObjectURL(file); const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const W = 640, H = 360, r = W / H; let sw = img.width, sh = img.width / r
      if (sh > img.height) { sh = img.height; sw = img.height * r }
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다.')) }
    img.src = url
  })
}

export const POST_IMG_MAX = 3
export const POST_IMG_CHARS = 200000
export const POST_IMG_SRC_MAX = 10 * 1024 * 1024
export function resizePostImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !PHOTO_TYPES.includes(file.type)) return reject(new Error('JPG·PNG·WEBP 이미지만 올릴 수 있습니다.'))
    if (file.size > POST_IMG_SRC_MAX) return reject(new Error('사진은 10MB 이하여야 합니다.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      for (const [scale, q] of [[960, 0.78], [960, 0.62], [800, 0.6], [640, 0.55], [480, 0.5]]) {
        const k = Math.min(1, scale / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k))
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
        const out = c.toDataURL('image/jpeg', q)
        if (out.length <= POST_IMG_CHARS) return resolve(out)
      }
      reject(new Error('사진 용량이 너무 커서 줄일 수 없습니다. 더 작은 사진을 올려 주세요.'))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다.')) }
    img.src = url
  })
}

// 활동 사진(갤러리·스터디): 한 번에 여러 장 올린다. 한 번에 올릴 수 있는 최대 장수.
export const PHOTO_BATCH_MAX = 10
