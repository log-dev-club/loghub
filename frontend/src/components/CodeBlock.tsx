import { useEffect, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef, ReactElement } from 'react'
import { isValidElement } from 'react'
import { copyText } from '../utils/clipboard'
import { languageFromClassName, languageLabel } from '../utils/codeLanguages'
import './CodeBlock.css'

type PreProps = ComponentPropsWithoutRef<'pre'> & { node?: unknown }

/** 글 화면의 코드 블록: 위쪽 바에 언어 이름과 복사 버튼을 붙인다 (react-markdown 의 pre 대체) */
function CodeBlock({ children, node, ...rest }: PreProps) {
  // react-markdown 이 넘기는 node(구문 트리)는 <pre> 의 HTML 속성이 아니므로 넘기지 않는다
  void node
  const preRef = useRef<HTMLPreElement>(null)
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [state])

  // rehype-highlight 가 <code> 에 붙인 className (지정 언어 또는 자동 감지 언어)
  const code = isValidElement(children)
    ? (children as ReactElement<{ className?: string }>)
    : null
  const language = languageFromClassName(code?.props.className)

  const copy = async () => {
    // 하이라이트용 span 을 뺀 실제 코드 텍스트만 복사한다
    const text = preRef.current?.querySelector('code')?.textContent ?? ''
    setState((await copyText(text.replace(/\n$/, ''))) ? 'copied' : 'failed')
  }

  return (
    <div className="code-block">
      <div className="code-block__bar">
        <span className="code-block__lang">{languageLabel(language)}</span>
        <button
          type="button"
          className={`code-block__copy ${state === 'copied' ? 'is-copied' : ''}`}
          onClick={copy}
          aria-label="코드 복사"
        >
          {state === 'copied' ? '복사됨 ✓' : state === 'failed' ? '복사 실패' : '복사'}
        </button>
      </div>
      <pre ref={preRef} {...rest}>
        {children}
      </pre>
    </div>
  )
}

export default CodeBlock
