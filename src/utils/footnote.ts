import type { EditorView } from '@codemirror/view'

/**
 * 脚注（footnote）快捷操作。
 *
 * 语法与渲染由 markdown-it-footnote 提供（remons-render-markdown 内置）：
 *   正文标注 `[^1]`，文末定义 `[^1]: 内容`。
 * 这里只补「插入入口」——手打编号 + 记得去文末补定义的成本太高。
 */

export interface FootnoteMarker {
  /** 标注 id，如 `1`、`note-a` */
  id: string
  /** 标注起点（`[` 所在位置） */
  from: number
  /** 标注终点（`]` 之后） */
  to: number
}

/** 收集正文里的脚注标注（`[^id]:` 是定义，不算引用） */
export function findFootnoteMarkers(doc: string): FootnoteMarker[] {
  const markers: FootnoteMarker[] = []
  const re = /\[\^([^\]\s]+)\]/g
  let m: RegExpExecArray | null
  while ((m = re.exec(doc))) {
    // 紧跟冒号的是定义行，不是引用
    if (doc[m.index + m[0].length] === ':') continue
    markers.push({ id: m[1], from: m.index, to: m.index + m[0].length })
  }
  return markers
}

/**
 * 下一个可用编号：全文已有纯数字编号的最大值 + 1。
 * 不只看引用，定义行里的编号也算——否则手写 `[^3]:` 后再插入会产生重复 id。
 * 只在插入时递增，不做删除后的重排（重排要重写全文，会打乱撤销栈与光标）。
 */
export function nextFootnoteIndex(doc: string): number {
  let max = 0
  const re = /\[\^(\d+)\]/g
  let m: RegExpExecArray | null
  while ((m = re.exec(doc))) max = Math.max(max, Number(m[1]))
  return max + 1
}

/** 光标是否正压在某个标注上 */
export function footnoteAt(doc: string, pos: number): FootnoteMarker | null {
  return findFootnoteMarkers(doc).find((m) => pos >= m.from && pos <= m.to) ?? null
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 定义行的内容起点（冒号后的位置）；没有定义返回 null */
function definitionContentPos(doc: string, id: string): number | null {
  const re = new RegExp(`^\\[\\^${escapeRegExp(id)}\\]:[ \\t]?`, 'm')
  const m = re.exec(doc)
  return m ? m.index + m[0].length : null
}

/**
 * 正文可插入范围的终点：第一条脚注定义行之前的最后一个非空白字符之后。
 * 连续点两次按钮时，光标往往还停在上一条定义里，若不夹住，标注会被插进定义文本中间。
 */
function bodyEnd(doc: string): number {
  const m = /^\[\^[^\]\s]+\]:/m.exec(doc)
  if (!m) return doc.length
  let end = m.index
  while (end > 0 && /\s/.test(doc[end - 1])) end--
  return end
}

/** 在文末追加定义时需要的分隔符，避免出现三四个空行 */
function tailSeparator(doc: string): string {
  if (/\n\n$/.test(doc)) return ''
  if (/\n$/.test(doc)) return '\n'
  return '\n\n'
}

/** 追加一条定义并把光标放到内容处；已存在则直接跳过去 */
function appendDefinition(view: EditorView, id: string): void {
  const doc = view.state.doc.toString()
  const existing = definitionContentPos(doc, id)
  if (existing !== null) {
    view.dispatch({ selection: { anchor: existing }, scrollIntoView: true })
    view.focus()
    return
  }
  const insert = `${tailSeparator(doc)}[^${id}]: `
  const end = view.state.doc.length
  view.dispatch({
    changes: { from: end, insert },
    selection: { anchor: end + insert.length },
    scrollIntoView: true,
  })
  view.focus()
}

/**
 * 工具栏「脚注」按钮：
 * 1. 光标压在已有标注上 → 跳到它的定义（再点一次即回到写内容处，类似 Obsidian 插件的双向往返）；
 * 2. 否则按当前最大编号 +1 插入标注（有选区时落在选区之后，等同 Word 在词尾打标），
 *    并在文末追加定义、光标落到冒号后面，直接写注释内容。
 */
export function insertFootnote(view: EditorView): void {
  const { state } = view
  const doc = state.doc.toString()

  const hit = footnoteAt(doc, state.selection.main.head)
  if (hit) {
    appendDefinition(view, hit.id)
    return
  }

  const id = String(nextFootnoteIndex(doc))
  const marker = `[^${id}]`
  // 光标若已落到定义区（连续点按钮的常见情况），退回到正文末尾插标注
  const insertAt = Math.min(state.selection.main.to, bodyEnd(doc))
  view.dispatch({ changes: { from: insertAt, insert: marker } })
  appendDefinition(view, id)
}
