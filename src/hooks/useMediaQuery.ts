import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

/**
 * 订阅一条 media query 的匹配状态。
 * 用 useSyncExternalStore 而不是 useState + useEffect：
 * 首帧就能拿到真实值，不会先按桌面布局渲染一帧再纠正（双栏闪一下再塌成单栏）。
 * 无 matchMedia（SSR / 单测环境）时安全回退为 false。
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const mql = window.matchMedia(query)
      // Safari < 14 没有 addEventListener，只能走已废弃的 addListener
      if (mql.addEventListener) {
        mql.addEventListener('change', onChange)
        return () => mql.removeEventListener('change', onChange)
      }
      mql.addListener(onChange)
      return () => mql.removeListener(onChange)
    },
    [query]
  )

  const getSnapshot = useCallback(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  }, [query])

  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

/** 窄屏判定断点：必须与 styles/variables.less 的 @mobile-max-width 保持一致 */
export const MOBILE_MAX_WIDTH = 768

/** 旧的视口查询断点常量，保留导出兼容；内部已改用容器宽度判定 */
export const MOBILE_QUERY = `(max-width: ${MOBILE_MAX_WIDTH}px)`

// SSR 环境下 useLayoutEffect 会告警，用 useEffect 兜底
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

/**
 * 测量元素自身宽度（随 ResizeObserver 实时更新）。
 * 取代按视口判断窄屏：宿主把编辑器嵌进 400px 侧栏而视口有 1440px 时，
 * 视口断点永远不会命中，组件会一直按桌面排版（双栏、40px 内边距）渲染。
 */
export function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState(0)

  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const read = () => {
      const next = el.getBoundingClientRect().width
      // 相同值不触发重渲染（RO 首次回调与手动读数会重复）
      setWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next))
    }

    // 布局阶段先同步量一次：首帧就按真实宽度排版，不会先闪一帧双栏再塌成单栏
    read()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', read)
      return () => window.removeEventListener('resize', read)
    }

    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return [ref, width] as const
}

export default useMediaQuery
