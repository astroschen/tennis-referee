export function speak(text: string, lang = 'zh-CN'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = 1
    window.speechSynthesis.speak(u)
  } catch {
    // 语音不可用时静默失败
  }
}
