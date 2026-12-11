import { forwardRef, useImperativeHandle } from 'react'
import type { Editor } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { EditorContent, ReactNodeViewRenderer, useEditor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { migrateMathStrings } from '@tiptap/extension-mathematics'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import ImageExtension from '@tiptap/extension-image'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { TableKit } from '@tiptap/extension-table'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Markdown } from 'tiptap-markdown'
import type { MarkdownStorage } from 'tiptap-markdown'
import GlobalDragHandle from 'tiptap-extension-global-drag-handle'
import { InlineMath, BlockMath } from './mathExtensions'
import SlashCommand from './SlashCommand'
import BubbleToolbar from './BubbleToolbar'
import CodeBlockView from './CodeBlockView'
import { detectLanguage, lowlight } from './lowlight'
import { looksLikeCode } from '../../utils/codeDetect'
import 'highlight.js/styles/github-dark.css'
import 'katex/dist/katex.min.css'
import './BlockEditor.css'

// 코드 블록: 오른쪽 위 언어 선택(저장 시 ```언어 로 남음)을 붙인 React 노드 뷰
const CodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView)
  },
}).configure({ lowlight })

function getMarkdown(editor: Editor | null): string {
  return (editor?.storage as { markdown?: MarkdownStorage } | undefined)?.markdown?.getMarkdown() ?? ''
}

export interface BlockEditorHandle {
  getMarkdown: () => string
  setContent: (markdown: string) => void
}

interface BlockEditorProps {
  onChange?: (markdown: string) => void
  /** 최초 마운트 시에만 사용되는 초기 마크다운 (게시물 수정 화면 프리필용). 이후 변경은 반영되지 않는다 */
  initialContent?: string
}

const BlockEditor = forwardRef<BlockEditorHandle, BlockEditorProps>(function BlockEditor(
  { onChange, initialContent },
  ref,
) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: { openOnClick: false, autolink: true },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === 'heading') return '제목'
          return "내용을 입력하거나 '/'를 눌러 명령어를 사용하세요"
        },
        includeChildren: true,
      }),
      ImageExtension,
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: false } }),
      CodeBlock,
      InlineMath.configure({ katexOptions: { throwOnError: false } }),
      BlockMath.configure({ katexOptions: { throwOnError: false, displayMode: true } }),
      Markdown.configure({ html: false, transformPastedText: true, transformCopiedText: true }),
      GlobalDragHandle.configure({ dragHandleWidth: 24 }),
      SlashCommand,
    ],
    content: initialContent ?? '',
    editorProps: {
      attributes: {
        class: 'tiptap block-editor__content markdown-body',
      },
      // 코드 붙여넣기: 마크다운 변환에 맡기면 줄이 문단으로 합쳐지고 들여쓰기가 사라지므로 직접 처리한다
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData('text/plain')
        if (!text) return false
        const { state } = view
        // 코드 블록 안에서는 줄바꿈·들여쓰기를 그대로 넣는다
        if (state.selection.$from.parent.type.name === 'codeBlock') {
          view.dispatch(state.tr.insertText(text.replace(/\r\n?/g, '\n')).scrollIntoView())
          return true
        }
        // ``` 로 감싼 마크다운은 기존 마크다운 붙여넣기가 코드 블록으로 바꿔 준다
        if (text.includes('```') || !looksLikeCode(text)) return false
        const code = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '')
        const node = state.schema.nodes.codeBlock.create(
          { language: detectLanguage(code) },
          state.schema.text(code),
        )
        view.dispatch(state.tr.replaceSelectionWith(node).scrollIntoView())
        return true
      },
    },
    onCreate: ({ editor }) => {
      // 마크다운 원문의 `$latex$` 인라인 수식 텍스트를 실제 렌더링되는 수식 노드로 변환
      migrateMathStrings(editor)
    },
    onUpdate: ({ editor }) => {
      onChange?.(getMarkdown(editor))
    },
  })

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () => getMarkdown(editor),
      setContent: (markdown: string) => {
        editor?.commands.setContent(markdown)
        if (editor) migrateMathStrings(editor)
        onChange?.(getMarkdown(editor))
      },
    }),
    [editor, onChange],
  )

  if (!editor) return null

  return (
    <div className="block-editor">
      <BubbleMenu
        editor={editor}
        shouldShow={({ editor, state }) => {
          const { selection } = state
          if (selection.empty || selection instanceof NodeSelection) return false
          return editor.isEditable
        }}
      >
        <BubbleToolbar editor={editor} />
      </BubbleMenu>
      <EditorContent editor={editor} />
    </div>
  )
})

export default BlockEditor
