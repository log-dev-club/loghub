/**
 * 텍스트를 클립보드에 복사한다. Clipboard API 를 못 쓰는 환경(HTTP 배포 등 보안 컨텍스트가 아닌 곳)에서는
 * 숨긴 textarea + execCommand('copy') 로 대신한다. 성공하면 true.
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 권한 거부 등은 아래 대체 방법으로 다시 시도한다
    }
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}
