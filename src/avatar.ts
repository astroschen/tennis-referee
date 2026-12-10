/**
 * 选手头像：把照片在浏览器里压缩成一张小 JPEG，以 data URL 形式存进选手数据。
 *
 * 为什么必须压缩：手机照片原始大小 2–5MB，而 localStorage 一个站点只有约 5MB，
 * 直接存 base64 会把存储撑爆。压缩到 144×144 后每张约 5–15KB。
 * 重新编码为 JPEG 还会去掉 EXIF（拍摄时间、位置等），照片只留在本机浏览器里。
 */
import { t } from './i18n'

export const AVATAR_SIZE = 144
/** 压缩目标：data URL 不超过这个字符数（约 36KB 原始数据） */
export const AVATAR_TARGET_CHARS = 48_000
/** 读取 / 导入时的硬上限：超过就视为无效头像丢弃，而不是拒绝整份数据 */
export const AVATAR_HARD_LIMIT = 200_000

const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

export function isValidAvatar(v: unknown): v is string {
  return typeof v === 'string' && v.length <= AVATAR_HARD_LIMIT && AVATAR_RE.test(v)
}

/** 格式不对或超限的头像返回 undefined（丢弃），不因此拒绝整份比赛数据 */
export function sanitizeAvatar(v: unknown): string | undefined {
  return isValidAvatar(v) ? v : undefined
}

/** 居中裁成正方形并缩放编码；mirror 用于前置摄像头（让结果与取景画面一致） */
function encodeSquare(source: CanvasImageSource, sw: number, sh: number, mirror = false): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('avatar.errNoCanvas'))
  const side = Math.min(sw, sh)
  const sx = (sw - side) / 2
  const sy = (sh - side) / 2
  // JPEG 没有透明通道，先铺白底，避免透明 PNG 变成黑块
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
  if (mirror) {
    ctx.translate(AVATAR_SIZE, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(source, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  // 画面复杂时逐级降低质量，直到落在目标大小内
  for (const q of [0.85, 0.7, 0.55, 0.4]) {
    const out = canvas.toDataURL('image/jpeg', q)
    if (out.length <= AVATAR_TARGET_CHARS) return out
  }
  return canvas.toDataURL('image/jpeg', 0.4)
}

/** 把用户选择 / 拍摄的照片文件转成头像 data URL */
export async function fileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error(t('avatar.errNotImage'))
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(t('avatar.errBadImage')))
      el.src = url
    })
    if (!img.naturalWidth || !img.naturalHeight) throw new Error(t('avatar.errBadImage'))
    return encodeSquare(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 从摄像头取景画面截取一帧作为头像 */
export function videoFrameToAvatar(video: HTMLVideoElement, mirror: boolean): string {
  if (!video.videoWidth || !video.videoHeight) throw new Error(t('avatar.errNotReady'))
  return encodeSquare(video, video.videoWidth, video.videoHeight, mirror)
}
