import type { ChangeEvent } from 'react'
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { LANGUAGE_OPTIONS, languageLabel, normalizeLanguage } from '../../utils/codeLanguages'

const UNWRAP = '__unwrap'

/** 에디터 코드 블록: 오른쪽 위에서 언어를 고르거나(저장 시 ```언어 로 남음) 코드 블록을 해제한다 */
function CodeBlockView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const raw = (node.attrs.language as string | null) ?? ''
  const language = raw ? normalizeLanguage(raw) : ''
  const known = LANGUAGE_OPTIONS.some((option) => option.id === language)

  const onChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value
    if (value === UNWRAP) {
      const pos = getPos()
      if (typeof pos === 'number') {
        editor.chain().focus().setTextSelection(pos + 1).toggleCodeBlock().run()
      }
      return
    }
    updateAttributes({ language: value || null })
  }

  return (
    <NodeViewWrapper className="editor-code-block">
      <select
        className="editor-code-block__lang"
        contentEditable={false}
        value={language}
        onChange={onChange}
        aria-label="코드 언어"
        title="코드 언어"
      >
        <option value="">자동 감지</option>
        {/* ```toml 처럼 목록에 없는 언어로 적힌 블록도 그대로 보여 준다 */}
        {language && !known && <option value={language}>{languageLabel(language)}</option>}
        {LANGUAGE_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
        <option value={UNWRAP}>코드 블록 해제</option>
      </select>
      <pre>
        <NodeViewContent<'code'> as="code" />
      </pre>
    </NodeViewWrapper>
  )
}

export default CodeBlockView
