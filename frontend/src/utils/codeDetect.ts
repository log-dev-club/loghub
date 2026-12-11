/**
 * 붙여넣은 일반 텍스트가 코드인지 판단한다 (에디터에서 코드를 붙여넣으면 코드 블록으로 바꾸기 위함).
 * 글을 코드로 잘못 바꾸면 불편하므로 보수적으로 판단한다: 신호 여러 개가 함께 보일 때만 코드로 본다.
 * 잘못 바뀐 경우 코드 블록 오른쪽 위 언어 선택에서 "코드 블록 해제"로 되돌릴 수 있다.
 */

const LIST_OR_HEADING = /^\s*([-*+] |\d+\. |#{1,6} |> )/
const CODE_LINE_END = /[;{}()[\]]\s*$/
const CODE_LINE_START = /^\s*[}\])]/
const INDENTED = /^( {2,}|\t)\S/
const KEYWORD_LINE =
  /^\s*(import |from \S+ import |export |const |let |var |function |def |class |return\b|if ?\(|for ?\(|while ?\(|fn |pub |use |#include|package |public |private |static |async |await |SELECT |INSERT |UPDATE |DELETE |CREATE |ALTER |FROM |WHERE |\$ |npm |npx |yarn |pnpm |cargo |docker |git |cd |sudo |pip |python |curl )/i
// Dockerfile 명령어는 대문자로만 쓰므로 대소문자를 구분해 따로 본다 (글 속 "run" 같은 단어와 섞이지 않게)
const DOCKERFILE_LINE = /^(FROM|RUN|COPY|ADD|WORKDIR|ENV|ARG|EXPOSE|CMD|ENTRYPOINT|USER|VOLUME|LABEL) \S/
const SYMBOLS = /[{}();=<>[\]]/g

export function looksLikeCode(text: string): boolean {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n')
  const nonEmpty = lines.filter((line) => line.trim() !== '')
  if (nonEmpty.length < 2) return false

  // 마크다운 목록·제목·인용이 대부분이면 글로 본다
  const markdownish = nonEmpty.filter((line) => LIST_OR_HEADING.test(line)).length
  if (markdownish / nonEmpty.length >= 0.5) return false

  const ratio = (re: RegExp) => nonEmpty.filter((line) => re.test(line)).length / nonEmpty.length
  const symbolCount = (text.match(SYMBOLS) ?? []).length
  const symbolDensity = symbolCount / Math.max(1, text.replace(/\s/g, '').length)

  let score = 0
  if (ratio(INDENTED) >= 0.3) score += 1
  if (nonEmpty.filter((l) => CODE_LINE_END.test(l) || CODE_LINE_START.test(l)).length / nonEmpty.length >= 0.4)
    score += 1
  const keywords = nonEmpty.filter((l) => KEYWORD_LINE.test(l) || DOCKERFILE_LINE.test(l)).length / nonEmpty.length
  if (keywords >= 0.6) score += 2
  else if (keywords >= 0.3) score += 1
  if (symbolDensity >= 0.05) score += 1
  return score >= 2
}
