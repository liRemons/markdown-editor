/**
 * 工具栏用的自绘图标（线性 16px，stroke 取 currentColor，与悬浮操作组风格一致）。
 * 单独放 .tsx：config.ts 是纯 .ts，不能写 JSX。
 */

/**
 * 脚注：上标编号 + 下方分隔线 + 注释行，对应「正文里一个编号，文末一条注释」。
 * 不能画成「数字 + 右侧横线」——那和有序列表图标几乎一样，窄屏更容易认错。
 */
export function FootnoteIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 上标编号 */}
      <path d="M3.1 6.2V2.4l-1.2.8" />
      {/* 注释分隔线 */}
      <path d="M2.4 9.1h11.2" />
      {/* 注释正文 */}
      <path d="M2.4 12h7.2" />
    </svg>
  )
}
