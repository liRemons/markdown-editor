import { useState } from 'react'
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
 * 默认只露一个贴左边缘的小 tab（不挡正文），hover 或点按后展开成按钮列；
 * 展开态由组件状态（点按，触屏用）与 CSS :hover（桌面用）共同驱动。
 * 图标统一 16px 线性风格、stroke 取 currentColor，
 * 颜色随 .md-action 的 color（组件库主题变量）自动跟随深浅主题。
 */

/** tab 上的展开指示：收起时朝右（按钮往右展开），展开后翻转 180° 朝左 */
function ChevronIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.2 3.6 10.6 8l-4.4 4.4" />
    </svg>
  )
}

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
  // 触屏没有 hover：靠点露出的那条边展开、点箭头收起；桌面 hover 也展开
  const [open, setOpen] = useState(false)
  /* 刚点「收起」时鼠标还压在按钮上，CSS :hover 会立刻把整列又拉开、箭头也不翻回来。
     这里锁一下 hover，等指针离开容器再解锁 */
  const [hoverLocked, setHoverLocked] = useState(false)

  if (!showTheme && !showImmersive && !showMode && !extra) return null

  const themeTitle = isDark ? '切换到浅色主题' : '切换到深色主题'
  const immersiveTitle = previewVisible
    ? '沉浸式编辑（隐藏预览）'
    : '退出沉浸式编辑（显示预览）'
  const modeTitle = mode === 'edit' ? '切换到只读预览' : '切换到可视化编辑'

  /** 点完动作顺手收起：不然窄屏上整列按钮一直盖着正文 */
  const run = (action?: () => void) => () => {
    action?.()
    /* 动作先执行，收起延后一点：立刻 setOpen(false) 会让整列在点击的同一帧开始往外跑，
       看着像「点一下就没了」；留 160ms 让按压反馈先落地，再跑 0.45s 的收起动画 */
    window.setTimeout(() => setOpen(false), 160)
  }

  return (
    <div
      className={`md-floating-actions${open ? ' is-open' : ''}${hoverLocked ? ' is-hover-locked' : ''}`}
      onPointerLeave={() => setHoverLocked(false)}
    >
      {/* 整列一起平移：收起塞进左边缘，只露出右边一条 */}
      <div className="md-floating-rail">
        <div className="md-floating-list">
          {/* 只读预览下没有「分栏」概念，隐藏沉浸式按钮 */}
          {showImmersive && mode === 'edit' && (
            <button
              type="button"
              className="md-action"
              title={immersiveTitle}
              aria-label={previewVisible ? '沉浸式编辑' : '退出沉浸式编辑'}
              aria-pressed={!previewVisible}
              /* 收起时只剩一条边露在外面，别让它进键盘 Tab 序列 */
              tabIndex={open ? 0 : -1}
              onClick={run(onToggleImmersive)}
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
              tabIndex={open ? 0 : -1}
              onClick={run(onToggleTheme)}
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
              tabIndex={open ? 0 : -1}
              onClick={run(onToggleMode)}
            >
              {mode === 'edit' ? <EyeIcon /> : <PencilIcon />}
            </button>
          )}
          {extra}
        </div>
        <button
          type="button"
          className="md-action md-floating-tab"
          aria-expanded={open}
          aria-label={open ? '收起快捷操作' : '展开快捷操作'}
          title={open ? '收起快捷操作' : '展开快捷操作'}
          onClick={(e) => {
            setOpen((v) => !v)
            // 收起后立刻取消按钮焦点，不然焦点环/悬停态会让箭头晚一步才翻回去
            setHoverLocked(open)
            e.currentTarget.blur()
          }}
        >
          <ChevronIcon />
        </button>
      </div>
    </div>
  )
}
