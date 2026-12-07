import type React from 'react'

/** 编辑器视图模式：可视化编辑 / 只读预览 */
export type EditorMode = 'edit' | 'preview'

export interface FloatingActionsProps {
  /** 当前是否深色主题，决定显示日/月图标 */
  isDark: boolean
  /** 当前视图模式 */
  mode: EditorMode
  /** 预览面板是否可见，决定面板图标形状与按压态 */
  previewVisible: boolean
  /** 是否渲染主题切换按钮 */
  showTheme: boolean
  /** 是否渲染沉浸式编辑按钮 */
  showImmersive: boolean
  /** 是否渲染「编辑 / 只读预览」切换按钮 */
  showMode: boolean
  /** 追加的自定义按钮（宿主的额外动作），渲染在按钮组末尾 */
  extra?: React.ReactNode
  onToggleTheme?: () => void
  onToggleImmersive?: () => void
  onToggleMode?: () => void
}

/**
 * 左下角悬浮操作组。
 * 图标统一 16px 线性风格、stroke 取 currentColor，
 * 颜色随 .md-action 的 color（组件库主题变量）自动跟随深浅主题。
 */

function SunIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.4v1.6M8 13v1.6M1.4 8h1.6M13 8h1.6M3.3 3.3l1.1 1.1M11.6 11.6l1.1 1.1M12.7 3.3l-1.1 1.1M4.4 11.6l-1.1 1.1" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.2 9.8A5.6 5.6 0 0 1 6.2 2.8a5.6 5.6 0 1 0 7 7Z" />
    </svg>
  )
}

/** split=true 表示双栏（显示预览），false 表示单栏沉浸 */
function PanelIcon({ split }: { split: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.4" />
      {split && <path d="M9.2 3.5v9" />}
    </svg>
  )
}

/** 只读预览态下显示：切回可视化编辑 */
function PencilIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.8 13.2 3.3 10.4 10.7 3a1.2 1.2 0 0 1 1.7 0l.6.6a1.2 1.2 0 0 1 0 1.7l-7.4 7.4-2.8.5Z" />
      <path d="M9.6 4.2l2.2 2.2" />
    </svg>
  )
}

/** 编辑态下显示：切到只读预览 */
function EyeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
      <path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2.1" />
    </svg>
  )
}

export default function FloatingActions({
  isDark,
  mode,
  previewVisible,
  showTheme,
  showImmersive,
  showMode,
  extra,
  onToggleTheme,
  onToggleImmersive,
  onToggleMode,
}: FloatingActionsProps) {
  if (!showTheme && !showImmersive && !showMode && !extra) return null

  const themeTitle = isDark ? '切换到浅色主题' : '切换到深色主题'
  const immersiveTitle = previewVisible
    ? '沉浸式编辑（隐藏预览）'
    : '退出沉浸式编辑（显示预览）'
  const modeTitle = mode === 'edit' ? '切换到只读预览' : '切换到可视化编辑'

  return (
    <div className="md-floating-actions">
      {/* 只读预览下没有「分栏」概念，隐藏沉浸式按钮 */}
      {showImmersive && mode === 'edit' && (
        <button
          type="button"
          className="md-action"
          title={immersiveTitle}
          aria-label={previewVisible ? '沉浸式编辑' : '退出沉浸式编辑'}
          aria-pressed={!previewVisible}
          onClick={onToggleImmersive}
        >
          <PanelIcon split={previewVisible} />
        </button>
      )}
      {showTheme && (
        <button
          type="button"
          className="md-action"
          title={themeTitle}
          aria-label={themeTitle}
          onClick={onToggleTheme}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>
      )}
      {showMode && (
        <button
          type="button"
          className="md-action"
          title={modeTitle}
          aria-label={modeTitle}
          onClick={onToggleMode}
        >
          {mode === 'edit' ? <EyeIcon /> : <PencilIcon />}
        </button>
      )}
      {extra}
    </div>
  )
}
