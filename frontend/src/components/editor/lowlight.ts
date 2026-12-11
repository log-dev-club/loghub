import { createLowlight, common } from 'lowlight'

/** 에디터 코드 블록 하이라이트와 붙여넣기 언어 감지에 같이 쓰는 lowlight (highlight.js common 언어) */
export const lowlight = createLowlight(common)

/** 이 정도 이상 확신할 때만 언어를 정한다. 낮으면 "자동 감지"로 두고 글 화면에서 다시 감지한다 */
const MIN_RELEVANCE = 5

export function detectLanguage(code: string): string | null {
  const result = lowlight.highlightAuto(code)
  const { language, relevance } = result.data ?? {}
  return language && (relevance ?? 0) >= MIN_RELEVANCE ? language : null
}
