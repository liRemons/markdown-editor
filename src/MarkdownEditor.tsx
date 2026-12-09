import { useState, useRef, useCallback, useEffect, useMemo, useSyncExternalStore, forwardRef, useImperativeHandle } from 'react'
import type React from 'react'
import { App, message, ConfigProvider, theme as antdTheme } from 'antd'
import Editor from './components/Editor'
import Preview from './components/Preview'
import SplitPanels from './components/Panel/SplitPanels'
import Toolbar from './components/Toolbar'
import EditDialog from './components/Dialog/EditDialog'
import FloatingActions from './components/FloatingActions'
import type { EditorMode } from './components/FloatingActions'
import RenderMarkdown, { ThemeProvider, useTheme } from 'remons-render-markdown'
import type { ThemeMode } from 'remons-render-markdown'
import componentRegistry from './registry/componentRegistry'
import { updateContainerProps, insertContainer } from './utils/writeContainer'
import { refreshContainers } from './components/Editor/containerWidget'
import { buildOpenTag, parseWrapAttributes as parseWrapAttributesFromText, TAG_BASE_KEY, type WrapInfo } from './utils/wrapTag'
import type { ContainerBlock, ContainerProps } from './utils/parseContainer'
import type { ToolbarButtonConfig, ImageUploadConfig, ComponentSchema, NotifyFn, FloatingActionsConfig } from './types'
import type { PreviewOptions } from './components/Preview'
import { ReadOutlined } from '@ant-design/icons'
import type { EditorView } from '@codemirror/view'
import { useFullscreen } from './hooks/useFullscreen'
import { useScrollSync } from './hooks/useScrollSync'
import { useContainerWidth, MOBILE_MAX_WIDTH } from './hooks/useMediaQuery'

export interface MarkdownEditorRef {
  getContent: () => string
}

/** 「分栏 / 沉浸式」选择的存储 key，固定内部维护，不对外暴露 */
const PREVIEW_STORAGE_KEY = 'remons-md-editor:show-preview'

/** 读上次的「分栏 / 沉浸式」选择；没记录、SSR、localStorage 不可用一律返回 null */
function readPreviewStorage(): boolean | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY)
    if (raw === 'true') return true
    if (raw === 'false') return false
  } catch {
    // 隐私模式 / 宿主禁用存储：当作没有记录
  }
  return null
}

/** 记住这次的「分栏 / 沉浸式」选择；写失败不影响功能，静默忽略 */
function writePreviewStorage(value: boolean) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREVIEW_STORAGE_KEY, String(value))
  } catch {
    // 配额满 / 禁用存储：忽略
  }
}

export interface MarkdownEditorProps {
  /** 初始内容（非受控） */
  defaultValue?: string
  /** 受控内容；传入时请同时提供 onChange，否则外部更新会覆盖本地编辑 */
  value?: string
  /** 内容变化回调 */
  onChange?: (value: string) => void
  /**
   * 是否显示右侧实时预览面板（受控）。
   * 传入后显隐完全由宿主决定；不传则用内部状态，初始值取自 defaultShowPreview。
   */
  showPreview?: boolean
  /** 非受控场景下预览面板的初始显隐，默认 true */
  defaultShowPreview?: boolean
  /** 预览面板显隐变化（点击左下角沉浸式按钮时触发），受控用法据此回写状态 */
  onShowPreviewChange?: (showPreview: boolean) => void
  /**
   * 主题模式（受控）：'light' | 'dark' | 'system'。
   * 不传则由组件内部维护（ThemeProvider，持久化到 localStorage['app-theme-mode']）；
   * 'system' 走 prefers-color-scheme，需要跟随宿主（如 VSCode 主题）时请由宿主解析成 light / dark 再传入。
   */
  themeMode?: ThemeMode
  /** 主题模式变化（点击左下角主题按钮时触发） */
  onThemeModeChange?: (mode: ThemeMode) => void
  /**
   * 左下角悬浮操作组配置：true 等价于 { theme: true, immersive: true, mode: true }，也是默认值。
   * 传 false 或按位关闭（{ mode: false }）可裁剪。
   */
  floatingActions?: boolean | FloatingActionsConfig
  /**
   * 视图模式（受控）：'edit' 可视化编辑 / 'preview' 只读预览。
   * 'preview' 下不挂载 CodeMirror 与工具栏，仅渲染 Markdown；
   * 注意切换模式会卸载编辑器实例，撤销历史与光标会重置。
   */
  mode?: EditorMode
  /** 非受控场景下的初始视图模式，默认 'edit' */
  defaultMode?: EditorMode
  /** 视图模式变化（点击左下角编辑/预览按钮时触发） */
  onModeChange?: (mode: EditorMode) => void
  /** 是否支持全屏 */
  fullscreen?: boolean
  /** Preview 渲染配置 */
  previewOptions?: PreviewOptions
  /** 图片上传配置 */
  uploadConfig?: ImageUploadConfig
  /**
   * 局部注册的容器 schema：仅对当前编辑器实例生效，
   * 同名时覆盖全局注册（useRegisterToolbar）的 schema。
   * 请传入稳定引用（组件外常量或 useMemo）。
   */
  schemas?: ComponentSchema[]
  /**
   * 提示注入点（如"请先配置图片上传功能"）。
   * 缺省使用宿主 antd App 上下文的 message，其次回退 console。
   */
  onNotify?: NotifyFn
}

/** 订阅注册中心版本，注册变化时触发重渲染 */
function useRegistryVersion(): number {
  const subscribe = useCallback((onChange: () => void) => componentRegistry.subscribe(onChange), [])
  const getSnapshot = useCallback(() => componentRegistry.getVersion(), [])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

const MarkdownEditorInner = (
  {
    defaultValue = '',
    value,
    onChange,
    showPreview,
    defaultShowPreview = true,
    onShowPreviewChange,
    themeMode,
    onThemeModeChange,
    floatingActions = true,
    mode,
    defaultMode = 'edit',
    onModeChange,
    fullscreen: fullscreenProp = true,
    previewOptions,
    uploadConfig,
    schemas,
    onNotify,
  }: MarkdownEditorProps,
  ref: React.Ref<MarkdownEditorRef>
) => {
  const [content, setContent] = useState(value ?? defaultValue)
  const [editorView, setEditorView] = useState<EditorView | null>(null)
  const [scrollDOM, setScrollDOM] = useState<HTMLElement | null>(null)
  // 预览侧传永久存在的 .preview 外壳（见 useScrollSync）：真正的滚动元素 .markdown-html
  // 可能晚于挂载出现或随内容重挂，由 hook 在事件时现查，不在此缓存易变节点
  const [previewEl, setPreviewEl] = useState<HTMLDivElement | null>(null)
  const { fullscreen, toggleFullscreen } = useFullscreen()
  useScrollSync(scrollDOM, previewEl, '.markdown > .markdown-html')

  // ===== 预览面板显隐：受控优先，未传则由内部维护 =====
  // 窄屏不提供双栏：每栏只剩一百多像素时两侧都不可读，因此无论宿主把 showPreview
  // 设成什么，渲染上都按单栏处理；视图切换能力保留在左下角的「编辑 / 只读预览」按钮上。
  // 判定依据是**组件自身宽度**（ResizeObserver）而不是视口宽度——嵌在窄侧栏、
  // 或 CMS 里只占 400px 时，视口断点永远命中不了，只能按容器宽度走。
  const [rootRef, rootWidth] = useContainerWidth<HTMLDivElement>()
  const isMobile = rootWidth > 0 && rootWidth <= MOBILE_MAX_WIDTH
  const previewControlled = showPreview !== undefined
  /* 非受控时优先取本地存储里的上次选择（"记住我是分栏还是沉浸式"），
     没有记录或存储不可用（隐私模式/SSR）才回落到 defaultShowPreview */
  const [previewInternal, setPreviewInternal] = useState(
    () => readPreviewStorage() ?? defaultShowPreview
  )
  const previewVisibleRaw = previewControlled ? (showPreview as boolean) : previewInternal
  const previewVisible = previewVisibleRaw && !isMobile

  const handleToggleImmersive = useCallback(() => {
    const next = !previewVisibleRaw
    if (!previewControlled) {
      setPreviewInternal(next)
      writePreviewStorage(next)
    }
    onShowPreviewChange?.(next)
  }, [previewVisibleRaw, previewControlled, onShowPreviewChange])

  // ===== 主题：受控优先，未传则由内部 ThemeProvider 维护 =====
  // ThemeProvider 负责把 resolved 主题写到 <html data-theme> 与 localStorage['app-theme-mode']，
  // 并监听 storage / matchMedia 变化，与 remons-render-markdown 的配色同源。
  const theme = useTheme()
  const themeControlled = themeMode !== undefined

  // 受控：外部值变化时同步给内部 ThemeProvider
  useEffect(() => {
    if (themeControlled && themeMode !== theme.mode) {
      theme.setMode(themeMode)
    }
    // 只响应外部值变化；theme.mode / theme.setMode 不入依赖，避免内部切换回声触发重同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeControlled, themeMode])

  // 非受控：内部切换后把最终模式回传宿主（受控场景由上面的 effect 驱动，不回传）
  const reportedThemeRef = useRef<ThemeMode | null>(null)
  useEffect(() => {
    if (reportedThemeRef.current === null) {
      reportedThemeRef.current = theme.mode
      return
    }
    if (theme.mode === reportedThemeRef.current) return
    reportedThemeRef.current = theme.mode
    if (themeControlled && theme.mode === themeMode) return
    onThemeModeChange?.(theme.mode)
  }, [theme.mode, themeControlled, themeMode, onThemeModeChange])

  const handleToggleTheme = useCallback(() => {
    // 按当前实际生效的深/浅取反，'system' 下也能切到相反主题
    const next: ThemeMode = theme.isDark ? 'light' : 'dark'
    if (themeControlled) {
      onThemeModeChange?.(next)
      return
    }
    theme.setMode(next)
  }, [theme.isDark, themeControlled, onThemeModeChange, theme.setMode])

  // 悬浮操作组：受控但没给回调时按钮点了也不会生效，直接不渲染
  const floatingConfig: FloatingActionsConfig | null =
    floatingActions === true ? {} : floatingActions || null
  const showThemeAction =
    !!floatingConfig && floatingConfig.theme !== false && (!themeControlled || !!onThemeModeChange)
  // 沉浸式（分栏显隐）按钮只在有双栏时才有意义，窄屏直接不渲染
  const showImmersiveAction =
    !!floatingConfig &&
    floatingConfig.immersive !== false &&
    !isMobile &&
    (!previewControlled || !!onShowPreviewChange)

  // ===== 视图模式：受控优先；'preview' 下不挂载 CodeMirror 与工具栏 =====
  const modeControlled = mode !== undefined
  const [modeInternal, setModeInternal] = useState<EditorMode>(defaultMode)
  const currentMode: EditorMode = modeControlled ? (mode as EditorMode) : modeInternal
  const previewMode = currentMode === 'preview'
  // 只读预览的滚动容器：外层全宽滚动（滚动条贴面板右缘），内层 960px 居中排版
  const previewScrollRef = useRef<HTMLDivElement | null>(null)

  const handleToggleMode = useCallback(() => {
    const next: EditorMode = currentMode === 'edit' ? 'preview' : 'edit'
    if (!modeControlled) setModeInternal(next)
    onModeChange?.(next)
  }, [currentMode, modeControlled, onModeChange])

  const showModeAction =
    !!floatingConfig && floatingConfig.mode !== false && (!modeControlled || !!onModeChange)

  // 容器编辑弹窗状态
  const [dialogVisible, setDialogVisible] = useState(false)
  const [dialogTypeName, setDialogTypeName] = useState('')
  const [dialogContainer, setDialogContainer] = useState<ContainerBlock | null>(null)
  // 每次打开弹窗递增：作为 EditDialog 内 Form 的 key，重挂载使 initialValues 重新生效
  const [dialogSeq, setDialogSeq] = useState(0)

  // wrapTags 属性编辑弹窗状态：容器与包裹两种编辑态互斥
  const [wrapDialogVisible, setWrapDialogVisible] = useState(false)
  const [wrapTypeName, setWrapTypeName] = useState('')
  const [wrapDialogProps, setWrapDialogProps] = useState<ContainerProps>({})
  const wrapInfoRef = useRef<WrapInfo | null>(null)

  const app = App.useApp()
  const notify = useCallback<NotifyFn>((type, text) => {
    if (onNotify) {
      onNotify(type, text)
      return
    }
    const messageApi = app?.message ?? message
    messageApi[type](text)
  }, [onNotify, app])

  // 受控模式：外部 value 变化时同步（跳过自身 onChange 引发的回环）
  const lastEmittedRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (value !== undefined && value !== lastEmittedRef.current) {
      setContent(value)
    }
  }, [value])

  const internalSetContent = useCallback((newContent: string) => {
    setContent(newContent)
    lastEmittedRef.current = newContent
    onChange?.(newContent)
  }, [onChange])

  // 暴露 getContent 方法
  useImperativeHandle(ref, () => ({
    getContent: () => content,
  }), [content])

  // 注册中心变化时重新生成工具栏按钮
  const registryVersion = useRegistryVersion()

  // schema 常在编辑器挂载之后才异步注册，而注册不是 CodeMirror 事务，
  // 不会触发 containerWidgetPlugin.update → 初始化时烘焙的 registered=false 得不到刷新，
  // 表现为“编辑按钮一开始没有、改一个字才出现”。版本变化时 dispatch 一个空 effect 唤醒插件重建装饰。
  useEffect(() => {
    editorView?.dispatch({ effects: refreshContainers.of(null) })
  }, [registryVersion, editorView])

  // 从注册中心（全局 + 局部）自动生成工具栏按钮
  const extraToolbarItems = useMemo<ToolbarButtonConfig[]>(() => {
    const merged = new Map<string, ComponentSchema>()
    for (const schema of componentRegistry.getAll()) {
      merged.set(schema.name, schema)
    }
    for (const schema of schemas ?? []) {
      merged.set(schema.name, schema)
    }
    return [...merged.values()].flatMap(schema => {
      // 支持 wrapTags 的标签包裹模式（配了 fields 时点击转为属性编辑弹窗）
      if (schema.wrapTags) {
        return {
          id: `wrap-${schema.name}`,
          schemaName: schema.name,
          label: schema.label,
          icon: schema.icon ?? ReadOutlined,
          wrapTags: schema.wrapTags,
          wrapBases: schema.wrapBases,
          fields: schema.fields,
        }
      }
      // 容器插入模式
      const defaultProps: ContainerProps = {}
      for (const field of schema.fields ?? []) {
        if (field.defaultValue !== undefined) {
          defaultProps[field.key] = field.defaultValue
        }
      }
      return {
        id: `container-${schema.name}`,
        label: schema.label,
        icon: schema.icon ?? ReadOutlined,
        handler: (view: EditorView) => insertContainer(view, schema.name, defaultProps),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registryVersion, schemas])

  const handleScrollReady = useCallback((dom: HTMLElement) => {
    setScrollDOM(dom)
  }, [])

  const handlePreviewRef = useCallback((node: HTMLDivElement | null) => {
    setPreviewEl(node)
  }, [])

  const handleViewReady = useCallback((view: EditorView) => {
    setEditorView(view)
  }, [])

  // 编辑容器属性时触发
  const handleEditContainer = useCallback((_view: EditorView, container: ContainerBlock) => {
    setDialogTypeName(container.typeName)
    setDialogContainer(container)
    setDialogSeq((seq) => seq + 1)
    setDialogVisible(true)
  }, [])

  // 工具栏 wrapTags 按钮点击：携带当前包裹位置与回显属性打开属性弹窗
  const handleOpenWrapDialog = useCallback((info: WrapInfo | null, typeName: string, props: ContainerProps) => {
    wrapInfoRef.current = info
    setWrapTypeName(typeName)
    setWrapDialogProps(props)
    setDialogSeq((seq) => seq + 1)
    setWrapDialogVisible(true)
  }, [])

  // 保存容器属性（仅写回编辑器，不关闭弹窗；关闭由 EditDialog 内部控制）
  const handleDialogSave = useCallback((newProps: ContainerProps) => {
    if (editorView && dialogContainer) {
      updateContainerProps(
        editorView,
        dialogContainer.startPos,
        dialogContainer.propsLineFrom,
        dialogContainer.propsLineTo,
        newProps,
        dialogContainer.quotePrefix
      )
    }
  }, [editorView, dialogContainer])

  // 关闭弹窗
  const handleDialogClose = useCallback(() => {
    setDialogVisible(false)
  }, [])

  // 保存 wrapTags 开标签属性：支持弹窗内切换标签类型（__tagBase）时同步重写闭标签；
  // 保留弹窗未收编的存量属性（如 class），刷新包裹位置供连续保存
  const handleWrapSave = useCallback((newProps: ContainerProps) => {
    const info = wrapInfoRef.current
    if (!editorView || !info) return
    // 目标基名：弹窗元字段优先，否则沿用当前包裹基名
    const meta = newProps[TAG_BASE_KEY]
    const targetBase = (meta === undefined || meta === '' ? info.base : String(meta)) || info.base
    // 剩除元字段后的普通属性与存量属性合并（存量优先保留未受弹窗接管的 class 等）
    const attrInput: ContainerProps = {}
    for (const [k, v] of Object.entries(newProps)) {
      if (k !== TAG_BASE_KEY) attrInput[k] = v
    }
    const attrs: ContainerProps = { ...parseWrapAttributesFromText(info.openText), ...attrInput }
    for (const [k, v] of Object.entries(attrs)) {
      if (v === '' || v === undefined || v === null) delete attrs[k]
    }
    const nextOpen = buildOpenTag(targetBase, attrs)
    const nextClose = `</${targetBase}>`
    const changes: Array<{ from: number; to: number; insert: string }> = [
      { from: info.openFrom, to: info.openTo, insert: nextOpen },
    ]
    // 基名变化（或旧闭标签文本不一致）时同步重写闭标签
    const curClose = editorView.state.doc.sliceString(info.closeFrom, info.closeTo)
    if (curClose !== nextClose) changes.push({ from: info.closeFrom, to: info.closeTo, insert: nextClose })
    editorView.dispatch({ changes })
    // 重算包裹位置（仅开标签长度变化影响其后偏移）供连续保存
    const openDelta = nextOpen.length - (info.openTo - info.openFrom)
    const newCloseFrom = info.closeFrom + openDelta
    wrapInfoRef.current = {
      openFrom: info.openFrom,
      openTo: info.openFrom + nextOpen.length,
      closeFrom: newCloseFrom,
      closeTo: newCloseFrom + nextClose.length,
      base: targetBase,
      openText: nextOpen,
    }
  }, [editorView])

  // 移除包裹：删除开闭标签，保留内部内容
  const handleWrapRemove = useCallback(() => {
    const info = wrapInfoRef.current
    if (!editorView || !info) return
    editorView.dispatch({
      changes: [
        { from: info.openFrom, to: info.openTo, insert: '' },
        { from: info.closeFrom, to: info.closeTo, insert: '' },
      ],
    })
    editorView.focus()
    wrapInfoRef.current = null
    setWrapDialogVisible(false)
  }, [editorView])

  const handleWrapDialogClose = useCallback(() => {
    setWrapDialogVisible(false)
    wrapInfoRef.current = null
  }, [])

  const editorNode = (
    <Editor
      value={content}
      onChange={internalSetContent}
      onScrollReady={handleScrollReady}
      onViewReady={handleViewReady}
      onEditContainer={handleEditContainer}
      uploadConfig={uploadConfig}
      onMessageNoUploadConfig={() => notify('warning', '请先配置图片上传功能')}
    />
  )

  return (
    <div
      ref={rootRef}
      className={[
        'markdown-editor-app',
        fullscreen ? 'fullscreen' : '',
        previewMode ? 'md-preview-mode' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {previewMode ? (
        // 只读预览：仅渲染 Markdown，不挂载 CodeMirror 与工具栏
        <div className="md-preview-only" ref={previewScrollRef}>
          <div className="md-preview-only-inner">
            <RenderMarkdown
              content={content}
              // 回到顶部监听外层滚动容器；宿主可在 previewOptions 中显式覆盖
              backTopTarget={() => previewScrollRef.current}
              {...(previewOptions as PreviewOptions)}
            />
          </div>
        </div>
      ) : (
        <>
          <Toolbar
            editorView={editorView}
            fullscreen={fullscreen}
            onToggleFullscreen={fullscreenProp ? toggleFullscreen : undefined}
            extraItems={extraToolbarItems}
            uploadConfig={uploadConfig}
            notify={notify}
            onOpenWrapDialog={handleOpenWrapDialog}
            tooltip={!isMobile}
          />
          {previewVisible ? (
            // 仅宽屏会走到这里：previewVisible 在窄屏被强制为 false
            <SplitPanels
              leftPanel={editorNode}
              rightPanel={
                <Preview
                  content={content}
                  ref={handlePreviewRef}
                  previewOptions={previewOptions}
                />
              }
            />
          ) : editorNode}
        </>
      )}
      {/* 容器属性编辑弹窗 */}
      <EditDialog
        visible={dialogVisible}
        typeName={dialogTypeName}
        currentProps={dialogContainer?.props ?? {}}
        initKey={dialogSeq}
        onSave={handleDialogSave}
        onClose={handleDialogClose}
      />
      {/* wrapTags 开标签属性编辑弹窗（带移除包裹动作） */}
      <EditDialog
        visible={wrapDialogVisible}
        typeName={wrapTypeName}
        currentProps={wrapDialogProps}
        initKey={dialogSeq}
        onSave={handleWrapSave}
        onClose={handleWrapDialogClose}
        onRemove={handleWrapRemove}
      />
      {floatingConfig && (
        <FloatingActions
          isDark={theme.isDark}
          mode={currentMode}
          previewVisible={previewVisible}
          showTheme={showThemeAction}
          showImmersive={showImmersiveAction}
          showMode={showModeAction}
          extra={floatingConfig.extra}
          onToggleTheme={handleToggleTheme}
          onToggleImmersive={handleToggleImmersive}
          onToggleMode={handleToggleMode}
        />
      )}
    </div>
  )
}

const MarkdownEditor = forwardRef<MarkdownEditorRef, MarkdownEditorProps>(MarkdownEditorInner)

/**
 * 把库内所有 antd 组件挂到当前主题：
 * <html data-theme="dark"> 只影响我们自绘的样式，antd 默认仍走浅色算法，
 * 弹窗、下拉、日期面板会保持白底。这里只按 isDark 切 defaultAlgorithm / darkAlgorithm，
 * 不给任何 token 覆盖 —— 配色完全交给 antd 自己，避免出现两套色板。
 */
const AntdThemeBridge = ({ children }: { children: React.ReactNode }) => {
  const { isDark } = useTheme()

  const config = useMemo(
    () => ({
      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    }),
    [isDark]
  )

  return <ConfigProvider theme={config}>{children}</ConfigProvider>
}

/**
 * 包一层 antd App 与 ThemeProvider：
 * - App 为库内部的 message 等反馈组件提供上下文；宿主已有 App 包裹时内层仅作兜底（component={false} 不额外渲染 DOM）。
 * - ThemeProvider 统一管理深浅主题（写 <html data-theme> + localStorage['app-theme-mode']），
 *   与 remons-render-markdown 的配色变量同源；受控用法由 themeMode / onThemeModeChange 透传。
 * 注意：必须用 forwardRef 透传 ref，React 18 下普通函数组件不接收 ref 属性，
 * 否则宿主通过 ref.getContent() 拿到的永远是空内容。
 */
const MarkdownEditorWithApp = forwardRef<MarkdownEditorRef, MarkdownEditorProps>((props, ref) => {
  return (
    <ThemeProvider>
      <AntdThemeBridge>
        <App component={false}>
          <MarkdownEditor {...props} ref={ref} />
        </App>
      </AntdThemeBridge>
    </ThemeProvider>
  )
})

export default MarkdownEditorWithApp
