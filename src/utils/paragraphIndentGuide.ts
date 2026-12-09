import { RangeSetBuilder } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'

/**
 * 段落缩进的视觉提示
 *
 * 行首那 2 个空格在等宽字体里只有半个汉字宽，扫一眼很难看出哪段缩进了。
 * 这里不改文本、不加标记，只给「段落第一行行首的 1–3 个空格」铺一条淡底色，
 * 相当于一条缩进参考条（与渲染侧 paragraph-indent 的识别条件保持一致）。
 */

/** 行首是这些标记时不是普通段落：列表、引用、标题、表格、围栏代码块、容器块 */
const BLOCK_START_RE = /^(?:[-*+]\s|\d+[.)]\s|>|#{1,6}(?:\s|$)|\||`{3,}|~{3,}|:::)/

const indentSpace = Decoration.mark({ class: 'cm-md-indent-space' })

function isParagraphStart(view: EditorView, lineNo: number): boolean {
  if (lineNo === 1) return true
  const prev = view.state.doc.line(lineNo - 1).text
  if (!prev.trim()) return true
  return BLOCK_START_RE.test(prev.trimStart())
}

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const { doc } = view.state

  for (const { from, to } of view.visibleRanges) {
    let pos = from
    while (pos <= to) {
      const line = doc.lineAt(pos)
      const leading = line.text.length - line.text.trimStart().length
      if (leading >= 1 && leading <= 3 && !BLOCK_START_RE.test(line.text.trimStart()) && isParagraphStart(view, line.number)) {
        builder.add(line.from, line.from + leading, indentSpace)
      }
      pos = line.to + 1
      if (pos > doc.length) break
    }
  }

  return builder.finish()
}

const guidePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = buildDecorations(view)
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildDecorations(update.view)
      }
    }
  },
  { decorations: (value) => value.decorations },
)

export const paragraphIndentGuide: Extension = guidePlugin

/** 参考条样式：只在那 2 个空格下面画一条极淡的短横，不铺底色，避免看起来像选区 */
export const paragraphIndentGuideTheme = EditorView.baseTheme({
  '.cm-md-indent-space': {
    boxShadow: 'inset 0 -2px 0 rgba(88, 166, 255, 0.45)',
    borderRadius: '1px',
  },
})
