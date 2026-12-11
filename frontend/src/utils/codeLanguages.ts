/**
 * 코드 블록 언어 이름. highlight.js(lowlight common) 의 언어 id → 화면에 보여 줄 이름.
 * 에디터 언어 선택 목록과 글 화면의 언어 표시가 같은 이름을 쓰도록 여기 한 곳에 둔다.
 */
const LABELS: Record<string, string> = {
  bash: 'Bash',
  shell: 'Shell',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  css: 'CSS',
  diff: 'Diff',
  go: 'Go',
  graphql: 'GraphQL',
  ini: 'INI',
  java: 'Java',
  javascript: 'JavaScript',
  json: 'JSON',
  kotlin: 'Kotlin',
  less: 'Less',
  lua: 'Lua',
  makefile: 'Makefile',
  markdown: 'Markdown',
  objectivec: 'Objective-C',
  perl: 'Perl',
  php: 'PHP',
  plaintext: '텍스트',
  python: 'Python',
  r: 'R',
  ruby: 'Ruby',
  rust: 'Rust',
  scss: 'SCSS',
  sql: 'SQL',
  swift: 'Swift',
  typescript: 'TypeScript',
  vbnet: 'VB.NET',
  wasm: 'WebAssembly',
  xml: 'HTML/XML',
  yaml: 'YAML',
}

/** 별칭 → highlight.js 언어 id (사용자가 ```js 처럼 짧게 쓴 경우) */
const ALIASES: Record<string, string> = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  rs: 'rust',
  sh: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  html: 'xml',
  kt: 'kotlin',
  'c++': 'cpp',
  cs: 'csharp',
  text: 'plaintext',
  txt: 'plaintext',
}

export function normalizeLanguage(lang: string): string {
  const lower = lang.toLowerCase()
  return ALIASES[lower] ?? lower
}

/** 화면에 보여 줄 언어 이름. 모르는 언어는 받은 그대로 보여 준다 */
export function languageLabel(lang: string | null | undefined): string {
  if (!lang) return '코드'
  const id = normalizeLanguage(lang)
  return LABELS[id] ?? lang
}

/** `hljs language-rust` 같은 className 에서 언어 id 를 꺼낸다 */
export function languageFromClassName(className: string | undefined): string | null {
  const match = className?.match(/(?:^|\s)language-([^\s]+)/)
  return match ? match[1] : null
}

/** 에디터 언어 선택 목록 (이름순) */
export const LANGUAGE_OPTIONS: { id: string; label: string }[] = Object.entries(LABELS)
  .map(([id, label]) => ({ id, label }))
  .sort((a, b) => a.label.localeCompare(b.label, 'ko'))
