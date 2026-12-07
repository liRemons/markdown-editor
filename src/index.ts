// 核心组件
export { default as MarkdownEditor } from './MarkdownEditor'
export type { MarkdownEditorProps, MarkdownEditorRef } from './MarkdownEditor'

// 注册容器到工具栏
export { useRegisterToolbar } from './hooks/useRegisterToolbar'

// iconfont 配置（quote/inlinecode 等内置图标依赖）
export { setIconfontScriptUrl, getIconfontScriptUrl } from './components/Icon/config'

// 类型
export type {
  ComponentSchema,
  DialogField,
  ToolbarButtonConfig,
  ImageUploadConfig,
  NotifyFn,
  FloatingActionsConfig,
} from './types'
export type { PreviewOptions } from './components/Preview'
/** 视图模式：可视化编辑 / 只读预览 */
export type { EditorMode } from './components/FloatingActions'
/** 主题模式：与 remons-render-markdown 的 ThemeProvider 共用同一套语义 */
export type { ThemeMode } from 'remons-render-markdown'
export type { ContainerProps, ContainerBlock } from './utils/parseContainer'
export type { WrapInfo } from './utils/wrapTag'
// wrapTags 多容器变体的弹窗元字段名（宿主 fields/renderDialog 中作为类型下拉的 key）
export { TAG_BASE_KEY } from './utils/wrapTag'

// 全局样式（主题变量 + 组件样式，随入口自动携带）
import './styles/index.less';
