import { EditorSelection } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/**
 * 段首 Tab = 切换「首行缩进」
 *
 * 不引入任何私有标记：缩进就是行首那 2 个空格，源码里一眼能看出哪段缩进了。
 *
 * CommonMark 里 1–3 个前导空格本来就是「普通段落 + 忽略空格」，4 个及以上才是缩进式
 * 代码块，所以这里固定用 2 个空格，语义完全不变；渲染侧读行首空格、折成 `text-indent: 2em`
 * （见 remons-render-markdown 的 paragraph-indent 插件）。
 *
 * 只在「光标位于普通正文段落行首」时接管 Tab，列表 / 引用 / 标题 / 表格 / 代码块一律放行，
 * 交给原有的列表缩进与默认命令。
 */

/** 缩进单位：2 个空格（不能到 4 个，否则会变成代码块） */
const INDENT_SPACE = '  '

/** 行首是这些标记时不是普通段落：列表、引用、标题、表格、围栏代码块、容器块 */
const BLOCK_START_RE = /^(?:[-*+]\s|\d+[.)]\s|>|#{1,6}(?:\s|$)|\||`{3,}|~{3,}|:::)/

/** 该行是否处于围栏代码块内部（向上扫同类型的开合围栏） */
function isInsideFence(view: EditorView, lineNo: number): boolean {
  const { doc } = view.state
  let fence: string | null = null
  for (let n = 1; n <= lineNo; n++) {
    const text = doc.line(n).text.trimStart()
    const m = text.match(/^(`{3,}|~{3,})/)
    if (!m) continue
    if (!fence) fence = m[1]
    else if (m[1].startsWith(fence[0].repeat(3)) && text.startsWith(fence)) fence = null
  }
  return fence !== null
}

/**
 * 开缩进前要不要先补一个空行
 *
 * 上一行是正文 / 列表项 / 引用行时，Markdown 会把当前行并进上一个块（懒续行），
 * 段首缩进无处生效；上一行是标题、分隔线、表格、围栏时本来就自成一块，不用补。
 */
function needsParagraphBreak(view: EditorView, lineNo: number): boolean {
  if (lineNo === 1) return false
  const prev = view.state.doc.line(lineNo - 1).text.trimStart()
  if (!prev.trim()) return false
  if (/^#{1,6}(?:\s|$)/.test(prev)) return false
  if (/^(`{3,}|~{3,})/.test(prev)) return false
  if (/^([-*_]\s*){3,}$/.test(prev)) return false
  if (/^\|/.test(prev)) return false
  return true
}

/** 光标是否停在行首（含行首缩进区） */
function atLineStart(view: EditorView): { line: ReturnType<EditorView['state']['doc']['lineAt']>; leading: number } | null {
  const sel = view.state.selection.main
  if (!sel.empty) return null

  const line = view.state.doc.lineAt(sel.head)
  const leading = line.text.length - line.text.trimStart().length
  if (sel.head - line.from > leading) return null
  return { line, leading }
}

/** 能否对这一行做缩进操作（不是列表 / 引用 / 标题 / 代码块这类块级行；空行也算，方便先缩进再写） */
function indentable(view: EditorView, lineNo: number, text: string): boolean {
  if (BLOCK_START_RE.test(text.trimStart())) return false
  return !isInsideFence(view, lineNo)
}

/** 在指定行上切换首行缩进（光标位置按事务映射自动跟随） */
function toggleIndentAtLine(view: EditorView, lineNo: number): boolean {
  const line = view.state.doc.line(lineNo)
  if (!indentable(view, lineNo, line.text)) return false

  const leading = line.text.length - line.text.trimStart().length
  if (leading > 3) return false

  // 已有 1–3 个前导空格 → 取消缩进
  if (leading > 0) {
    view.dispatch({
      changes: { from: line.from, to: line.from + leading, insert: '' },
      userEvent: 'input.indent',
    })
    return true
  }

  // 开新段落：上一行还有正文时先补空行，否则缩进会被合并进上一段
  const insert = needsParagraphBreak(view, lineNo) ? `\n${INDENT_SPACE}` : INDENT_SPACE
  view.dispatch({
    changes: { from: line.from, insert },
    userEvent: 'input.indent',
  })
  return true
}

/**
 * Tab：加 / 去行首 2 空格（只在行首生效，行内 Tab 不抢）
 * @returns 是否已处理（false 时交回后续 Tab 命令，例如列表缩进）
 */
export function toggleParagraphIndent(view: EditorView): boolean {
  const hit = atLineStart(view)
  if (!hit) return false
  return toggleIndentAtLine(view, hit.line.number)
}

/**
 * 工具栏「首行缩进」按钮：作用于光标所在段落的第一行
 *
 * 光标落在段落中间也能用，所以先向上找到段落的起始行；列表 / 引用 / 标题等块级行不处理。
 */
export function toggleParagraphIndentAtCursor(view: EditorView): boolean {
  const line = view.state.doc.lineAt(view.state.selection.main.head)

  let startNo = line.number
  while (startNo > 1) {
    const prev = view.state.doc.line(startNo - 1).text
    if (!prev.trim() || BLOCK_START_RE.test(prev.trimStart())) break
    startNo--
  }

  return toggleIndentAtLine(view, startNo)
}

/** Shift-Tab：只负责去掉段落缩进，列表的反缩进仍交给 dedentMarkdownList */
export function dedentParagraphIndent(view: EditorView): boolean {
  const hit = atLineStart(view)
  if (!hit) return false
  const { line, leading } = hit
  if (leading < 1 || leading > 3) return false
  if (!indentable(view, line.number, line.text)) return false

  view.dispatch({
    changes: { from: line.from, to: line.from + leading, insert: '' },
    selection: EditorSelection.cursor(line.from),
    userEvent: 'input.indent',
  })
  return true
}

/**
 * Enter：正文里回车默认「分段」——补一个空行，光标落到空行下面
 *
 * 中文写作一行一段、段间空行是常态。新段落沿用当前行的行首缩进（1–3 个空格），
 * 所以缩进段落回车后直接接着写，下一段天然也是缩进段落。
 * 列表 / 引用 / 标题 / 表格 / 代码块里一律交回默认行为。
 */
export function insertParagraphBreak(view: EditorView): boolean {
  const sel = view.state.selection.main
  if (!sel.empty) return false

  const line = view.state.doc.lineAt(sel.head)
  if (!line.text.trim()) return false
  if (!indentable(view, line.number, line.text)) return false

  const leading = line.text.length - line.text.trimStart().length
  const indent = leading >= 1 && leading <= 3 ? ' '.repeat(leading) : ''

  // 下一行已有正文 → 只补一个换行，空行落在两段之间；
  // 文档末尾（或下一行本来就是空行）→ 补两个换行，光标停在新的空行上
  const nextText = line.number < view.state.doc.lines ? view.state.doc.line(line.number + 1).text : null
  const insert = (nextText && nextText.trim() ? '\n' : '\n\n') + indent

  view.dispatch({
    changes: { from: sel.head, insert },
    selection: EditorSelection.cursor(sel.head + insert.length),
    scrollIntoView: true,
  })
  return true
}
