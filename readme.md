# remons-markdown-editor

基于 React 的 Markdown 编辑器组件，支持工具栏编辑、实时预览、同步滚动和自定义容器等功能。

## 安装

```bash
npm install remons-markdown-editor
```

## 基本用法

入口已自动携带组件样式，无需手动导入 CSS；若使用打包器的 sideEffects 裁剪，也可显式引入 `remons-markdown-editor/style.css`。

```tsx
import { MarkdownEditor } from 'remons-markdown-editor'

export default function App() {
  return <MarkdownEditor />
}
```

## API

### MarkdownEditorProps

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| value | string | - | 受控模式下的内容（需配合 onChange 使用） |
| defaultValue | string | '' | 非受控模式下的初始内容 |
| onChange | (value: string) => void | - | 内容变更回调 |
| showPreview | boolean | - | 预览面板显隐（受控）；不传则由内部维护，初始值取上次的本地选择（没有记录时用 `defaultShowPreview`） |
| defaultShowPreview | boolean | true | 非受控场景下预览面板的初始显隐（`localStorage` 里没有记录时才生效） |
| onShowPreviewChange | (show: boolean) => void | - | 预览面板显隐变化（点击左下角沉浸式按钮时触发） |
| themeMode | `'light' \| 'dark' \| 'system'` | - | 主题模式（受控）；不传则由内部 ThemeProvider 维护并持久化到 `localStorage['app-theme-mode']` |
| onThemeModeChange | (mode: ThemeMode) => void | - | 主题模式变化（点击左下角主题按钮时触发） |
| floatingActions | `boolean \| FloatingActionsConfig` | `true` | 左下角悬浮操作组；`true` 等价于 `{ theme: true, immersive: true, mode: true }`，传 `false` 关闭 |
| mode | `'edit' \| 'preview'` | - | 视图模式（受控）；`preview` 下不挂载 CodeMirror 与工具栏，仅渲染 Markdown |
| defaultMode | `'edit' \| 'preview'` | 'edit' | 非受控场景下的初始视图模式 |
| onModeChange | (mode: EditorMode) => void | - | 视图模式变化（点击左下角编辑/预览按钮时触发） |
| fullscreen | boolean | true | 是否显示全屏按钮 |
| previewOptions | PreviewOptions | - | 预览渲染配置，类型继承自 `RenderMarkdownProps` |
| languages | Record<string, any> \| null | - | 代码高亮语言包（与内置 languagesCommon 合并注册） |
| uploadConfig | ImageUploadConfig | - | 图片上传配置 |
| schemas | ComponentSchema[] | - | 局部注册的容器 schema，仅对当前实例生效，同名时覆盖全局注册 |
| onNotify | (type, content) => void | - | 提示注入点，缺省使用 antd App 上下文的 message |

> 同页面存在多个编辑器实例时，推荐用 `schemas` 局部注册代替 `useRegisterToolbar`，避免全局注册表互相覆盖。

#### 左下角悬浮操作组

```tsx
// 非受控：显隐、主题、视图模式均由组件内部维护（主题持久化到 localStorage）
<MarkdownEditor floatingActions />

// 受控：由宿主决定，适用于标题栏命令、跨面板同步等场景
<MarkdownEditor
  showPreview={showPreview}
  onShowPreviewChange={setShowPreview}
  mode={mode}
  onModeChange={setMode}           // 'edit' | 'preview'
  themeMode={themeMode}            // 'light' | 'dark'；'system' 建议由宿主解析后传入
  onThemeModeChange={setThemeMode}
  floatingActions={{ theme: true, immersive: true, mode: true }}
/>
```

> `showPreview` / `themeMode` 传了值但没给对应回调时，按钮不会渲染——受控却无法回写，点了也不会生效。

### MarkdownEditorRef

| 方法名 | 返回类型 | 说明 |
|--------|----------|------|
| getContent | () => string | 获取当前编辑器内容 |

### PreviewOptions

预览渲染配置，类型即 `Omit<RenderMarkdownProps, 'content'>`（来自 `remons-render-markdown` v2）：

```typescript
import type { RenderMarkdownProps } from 'remons-render-markdown'

export type PreviewOptions = Omit<RenderMarkdownProps, 'content'>
```

常用字段（v2 重命名后的新名，旧名仍可用但已废弃）：

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| customRenderers | MarkdownPlugin[] | - | 自定义 markdown-it 渲染插件 |
| excludedSelectors | string[] | - | 图片预览排除名单（实例级） |
| enableMermaid | boolean | - | 是否将 mermaid 代码块渲染为图表（旧名 isSlotMermaid） |
| showCollapseButton | boolean | - | 是否显示代码折叠按钮（旧名 isShowCollapsed） |
| defaultCollapsed | boolean | - | 代码块默认是否折叠 |
| showBackTop | boolean | - | 是否显示返回顶部 |
| showToc | boolean | - | 是否显示目录（TOC） |
| incremental | boolean | - | 是否启用增量渲染（旧名 useIncremental） |
| isPrintPreview | boolean | - | 是否为打印模式 |
| toolbarDebounceMs | number | - | 工具栏/mermaid 扫描防抖延迟（旧名 mermaidDebounce） |
| cdn | Record<string, string> | - | 自定义 CDN 配置 |
| transformSource | (text: string) => string | - | 渲染前改写 mermaid 源码（旧名 chartConfig） |
| html | boolean | true | 是否渲染源码中的原生 HTML |
| validateLink | (url: string) => boolean | - | 覆盖链接校验 |

更多配置请参考 [remons-render-markdown](https://github.com/liRemons/render-markdown)。

### ImageUploadConfig

图片上传配置：

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| uploadUrl | string | - | 图片上传接口地址（需与 onUploadImage 二选一） |
| onUploadImage | (file: File) => Promise<string \| null> | - | 自定义图片上传函数（优先级高于 uploadUrl） |
| onGetUploadUrl | (result: any) => string \| null | - | 处理服务器返回结果的回调，用于自定义 URL 提取逻辑 |

## 窄容器适配

判定依据是**组件自身宽度**（`ResizeObserver` + CSS `@container`），不是视口宽度。宿主把编辑器嵌进 400px 侧栏、抽屉或双栏布局的一侧时，即使视口有 1440px 也会正确切到窄屏样式；纯靠 `@media` 做不到这一点。

容器宽度 ≤ 768px 时：

- 不渲染双栏 `Splitter`。两栏各一百多像素时两侧都不可读，因此 `showPreview` 的取值在窄容器被忽略，始终单栏渲染；容器变宽后回到宿主设定的状态。
- 左下角「编辑 / 只读预览」切换按钮保留，作为窄屏下唯一的视图切换入口；「沉浸式（分栏显隐）」按钮在窄屏不渲染。
- 工具栏保持单行横向滑动（不换行，避免占掉半屏竖向空间），按钮尺寸与桌面一致（32px），只把滚动条收细到 3px 作为可滑提示。
- 只读预览的留白：桌面 `24px 40px 56px`、窄容器 `16px 16px 32px`。同时把 `remons-render-markdown` 根节点自带的 `10px 8px` padding 在预览态清零，否则会和容器留白叠加（设 16px 实际缩进 24px）。
- 悬浮按钮尺寸沿用桌面 32px（不放大了，放大反而更挡正文），并改成**贴边收起**（对齐 remons.cn 的做法）：整列 32px 圆钮贴着面板左边缘；收起时其余按钮整颗移出边缘、完全藏起来，只留底部的开关箭头露出 18px（`translateX(-14px)`，其余 `translateX(-32px)`，由容器的 `overflow: hidden` 裁掉）；**默认展开**，展开/收起只由点击驱动（桌面鼠标掠过不再展开），点箭头整列向右滑出（0.45s），箭头 `›` / `‹` 翻转，再点收起。按钮之间的缝隙也算交互区。所有按钮点击后都会主动 `blur()`，避免触屏上焦点留在按钮上。
- 非受控（不传 `showPreview`）时，「分栏 / 沉浸式」的选择会写进 `localStorage['remons-md-editor:show-preview']`，下次打开沿用上次选择；受控时完全不读不写，由宿主决定。窄容器强制单栏不会覆盖这个记录，宽度恢复后自动回到上次的布局。
- 编辑器正文与行号统一 14px，且是显式写死的：不写会跟着祖先漂移（双栏继承 antd `Splitter` 的 14px，单栏/窄屏继承根节点 16px）。
- 窄屏工具栏不挂 `Tooltip`（触屏点按会误弹气泡挡住输入区），桌面保持悬停提示。可用 `Toolbar` 的 `tooltip` 属性控制，编辑器内部按容器宽度传入。
- 全屏与演示容器改用 `100dvh`，跟随移动端地址栏收放。

宿主接入时注意两点：

1. 组件根节点是 `height: 100%`，需要父级给出确定高度（如 `height: 100dvh`、flex 分配的高度）；直接放进自然流文档会塌成 0。
2. 编辑器正文与行号固定 14px（`.cm-scroller` 上显式声明）。窄屏若想更小要自己覆盖，但别低于 16px 的输入框字号底线——iOS Safari 聚焦时会自动放大整个页面。

> 阈值两侧要一起改：JS 侧 `MOBILE_MAX_WIDTH`（`hooks/useMediaQuery` 导出）、样式侧 `@mobile-max-width`（`styles/variables.less`）。
> 容器查询需要 Chrome 105+ / Safari 16+；不支持时回落到同值的 `@media`（按视口），整页铺满手机的用法不受影响。

## 脚注

工具栏「脚注」按钮（`[^n]` 图标，位于「引用」之后）走的是 `markdown-it-footnote` 语法，渲染由 `remons-render-markdown` 内置支持，接入方无需额外配置。行为：

- 光标在正文：按全文已有数字编号的最大值 +1 生成标注，插在光标（或选区末尾）处，同时在文末追加 `[^n]: `，光标直接落到冒号后，可以立刻写注释内容。
- 光标压在已有标注上：不再新增，跳到该编号的定义处；定义缺失时补建。
- 光标停在定义区时再点按钮：标注插到正文最后一段末尾，不会插进定义文本里。

已知边界：不自动重排已有编号（删掉中间一条，后面不会顺延）；代码块里出现 `[^n]` 也会被当成编号参与统计（与 Typora 一致的取舍）。

## 中文首行缩进

段落第一行行首按 `Tab`：行首加 **2 个空格**，预览里该段 `text-indent: 2em`（缩进 2 字符）；再按 `Tab` 或 `Shift-Tab` 取消。

- 工具栏「首行缩进」按钮（`≡` 首行短一截的自绘图）等价于在段落第一行按 Tab：作用于光标所在段落的第一行，再点一次取消；列表 / 引用 / 标题 / 表格 / 代码块里点击不生效。
- 用空格而不是私有标记：1–3 个前导空格在 CommonMark 里就是「普通段落 + 忽略空格」，4 个及以上才是缩进式代码块。2 个空格既不改语义，源码里又能直接看出哪段缩进了。
- 上一行还是正文（中间没有空行）时按 Tab，会先补一个空行再缩进：Markdown 会把紧邻的两行并成同一段落，不空行的话缩进无处生效。上一行是标题 / 分隔线 / 表格时不会多插空行。
- 正文里 **Enter = 分段**：自动补一个空行，光标落到空行后面，不再继承行首空格；新段落沿用当前段的缩进（缩进段落回车后直接接着写，下一段依然是缩进段落）。列表 / 引用 / 标题 / 表格 / 代码块里保持编辑器的默认回车行为。
- 只在「普通正文段落的第一行行首」接管 Tab：列表、引用、标题、表格、代码块一律放行（列表行 Tab 仍是 4 空格列表缩进）。列表 / 引用内部的前导空格属于结构缩进，渲染侧不会当首行缩进。
- 想整篇统一缩进：`previewOptions={{ paragraphIndent: true }}`；此时单段要取消就删掉行首空格（也兼容老的段尾 `{.md-no-indent}` 标记）。
- 渲染侧规则在 `remons-render-markdown` 的 `paragraph-indent` 插件里，编辑器只负责写空格。

## 使用示例

### 自定义预览配置

```tsx
import { MarkdownEditor } from 'remons-markdown-editor'
import type { PreviewOptions } from 'remons-markdown-editor'
import { languagesCommon } from 'remons-render-markdown'

function App() {
  const previewOptions: PreviewOptions = {
    // 自定义 markdown-it 插件，可使用 remons-markdown-plugins 按需导入
    // 参考 https://github.com/liRemons/markdown-plugin
    customRenderers: [
      (md) => md.use(yourCustomPlugin)
    ],
    // 禁用 mermaid 图表渲染
    enableMermaid: false,
    // 自定义排除选择器
    excludedSelectors: ['.my-custom-class'],
  }

  // 高亮语言包通过独立的 languages prop 传入（在 languagesCommon 基础上扩展）
  return <MarkdownEditor previewOptions={previewOptions} languages={{ ...languagesCommon }} />
}
```

### 自定义图片上传

```tsx
import { MarkdownEditor } from 'remons-markdown-editor'
import type { ImageUploadConfig } from 'remons-markdown-editor'
import 'remons-markdown-editor/style.css'

function App() {
  // 方式一：配置上传地址
  const uploadConfig: ImageUploadConfig = {
    uploadUrl: 'https://your-api.com/upload/image'
  }
  return <MarkdownEditor uploadConfig={uploadConfig} />

  // 方式二：自定义上传函数（完全接管上传逻辑）
  const customUpload: ImageUploadConfig = {
    onUploadImage: async (file) => {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': 'Bearer your-token'
        }
      })

      const result = await response.json()
      // 返回图片 URL，失败返回 null
      return result.url || null
    }
  }
  return <MarkdownEditor uploadConfig={customUpload} />

  // 方式三：自定义 URL 提取逻辑（服务器返回相对路径时）
  const uploadWithTransform: ImageUploadConfig = {
    uploadUrl: 'https://your-api.com/upload/image',
    onGetUploadUrl: (result) => {
      const path = result.data?.path
      // 如果返回的是相对路径，拼接为完整 URL
      if (path && path.startsWith('/')) {
        return `https://your-api.com${path}`
      }
      return path || null
    }
  }
  return <MarkdownEditor uploadConfig={uploadWithTransform} />
}
```

`uploadUrl` 或 `onUploadImage` 至少需要配置一个；未配置时图片上传按钮仍可点击，点击后会提示先配置图片上传功能。

- **uploadUrl**：配置后，编辑器会使用 `FormData` 格式发送 `POST` 请求，`file` 字段为图片文件。接口返回的 `data.path` 将作为图片地址。
- **onUploadImage**：自定义上传函数，完全接管上传逻辑。接收 `File` 对象，返回 `Promise<string | null>`，返回的图片 URL 会直接插入到编辑器中。
- **onGetUploadUrl**：处理服务器返回结果的回调，用于自定义 URL 提取逻辑。当服务器返回的数据格式与默认格式不一致时，可通过此回调提取和转换 URL。

### 自定义容器

支持两种注册模式：

#### 自动表单模式（推荐）

如果字段的 `componentType` 已配置，弹窗会自动生成对应表单，无需手动编写 `renderDialog`：

```tsx
import { MarkdownEditor, useRegisterToolbar } from 'remons-markdown-editor'
import { AlertOutlined } from '@ant-design/icons'
import 'remons-markdown-editor/style.css'

const schema = {
  name: 'alert',
  label: '警告框',
  icon: <AlertOutlined />,
  fields: [
    { key: 'type', name: '类型', componentType: 'select', defaultValue: 'info',
      componentProps: { options: [
        { label: '信息', value: 'info' },
        { label: '成功', value: 'success' },
        { label: '警告', value: 'warning' },
        { label: '错误', value: 'error' },
      ]} },
    { key: 'content', name: '内容', componentType: 'textarea', defaultValue: '',
      componentProps: { rows: 3 } },
    { key: 'enabled', name: '启用', componentType: 'switch', defaultValue: true },
  ],
}

export default function App() {
  useRegisterToolbar(schema)
  return <MarkdownEditor />
}
```

支持的 componentType：
- `input` - 文本输入框
- `textarea` - 多行文本框
- `number` - 数字输入框
- `select` - 下拉选择（需配置 `componentProps.options`）
- `switch` - 开关
- `slider` - 滑块
- `rate` - 评分
- `color` - 颜色选择器
- `date` - 日期选择
- `dateRange` - 日期范围选择

#### 容器模式（自定义渲染）

插入 `:::name` 格式的容器，支持弹窗编辑属性。需要手动编写 `renderDialog` 自定义渲染弹窗内容：

```tsx
import { MarkdownEditor, useRegisterToolbar } from 'remons-markdown-editor'
import 'remons-markdown-editor/style.css'

const schema = {
  name: 'alert',
  label: '警告框',
  icon: <AlertOutlined />,
  fields: [{ key: 'level', defaultValue: 'info' }],
  renderDialog: ({ props, onChange }) => (
    <div>
      <input
        value={props.level}
        onChange={e => onChange('level', e.target.value)}
      />
    </div>
  ),
}

export default function App() {
  useRegisterToolbar(schema)
  return <MarkdownEditor />
}
```

#### 标签包裹模式

插入简单的标签包裹文本，如 `<plugin-container>...</plugin-container>`，适合不需要弹窗编辑的场景：

```tsx
import { MarkdownEditor, useRegisterToolbar } from 'remons-markdown-editor'
import 'remons-markdown-editor/style.css'

export default function App() {
  useRegisterToolbar({
    name: 'plugin-container',
    label: '自定义容器',
    icon: <AlertOutlined />,
    wrapTags: ['<plugin-container>', '</plugin-container>'],
  })
  return <MarkdownEditor />
}
```

点击对应按钮会自动切换（添加/移除）标签包裹。

### 批量注册

```tsx
export default function App() {
  useRegisterToolbar([schema1, schema2, schema3])
  return <MarkdownEditor />
}
```

### ComponentSchema

| 属性名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| name | string | 是 | 容器/组件名称 |
| label | string | 是 | 工具栏按钮显示的标签 |
| icon | ReactNode | 否 | 工具栏按钮显示的图标 |
| fields | DialogField[] | 容器模式可选（自动表单模式需要 componentType） | 弹窗属性字段配置 |
| renderDialog | Function | 容器模式可选（自动表单模式不需要） | 弹窗内容渲染函数 |
| wrapTags | [string, string] | 标签模式必填 | 开闭标签对，如 `['<tag>', '</tag>']` |

注：`wrapTags` 模式下不需要 `fields` 和 `renderDialog`。两种模式只需配置一种。

如果 `fields` 中的字段配置了 `componentType`，则会自动生成表单，无需 `renderDialog`。

### DialogField

弹窗属性字段配置：

| 属性名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| key | string | 是 | 字段唯一标识 |
| name | string | 否 | 字段标签（默认使用 key） |
| componentType | string | 否 | 组件类型，支持：`input`、`textarea`、`number`、`select`、`switch`、`slider`、`rate`、`color`、`date`、`dateRange` |
| componentProps | object | 否 | 传递给组件的属性 |
| defaultValue | any | 否 | 字段默认值 |

当 `fields` 中的字段配置了 `componentType` 时，弹窗会自动生成对应表单，无需手动编写 `renderDialog`。

## 依赖

此包需要 React 18 作为 peer dependency。
