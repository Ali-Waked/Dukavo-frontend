import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

interface InViewOptions {
  /** How much of the element must be visible before it counts as in view. */
  threshold?: number
  /** Shrinks the observation area so an element reveals just after entering. */
  rootMargin?: string
}

/**
 * One-shot intersection observer for scroll-triggered motion.
 *
 * Marketing visuals need to draw their connectors when they actually reach the
 * viewport, not when they mount — otherwise the animation is over before the
 * visitor scrolls to it. This composable exposes the element ref to bind and a
 * boolean that flips once, then disconnects, so nothing keeps observing or
 * re-runs when the user scrolls back up.
 *
 * If `IntersectionObserver` is missing the element is treated as visible
 * immediately, which keeps the illustration readable instead of blank.
 */
export function useInView<T extends Element = HTMLElement>(
  options: InViewOptions = {},
): { el: Ref<T | null>; inView: Ref<boolean> } {
  const el = ref<T | null>(null) as Ref<T | null>
  const inView = ref(false)

  let observer: IntersectionObserver | null = null

  onMounted(() => {
    if (typeof IntersectionObserver === 'undefined') {
      inView.value = true
      return
    }

    observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return
        }

        inView.value = true
        observer?.disconnect()
        observer = null
      },
      {
        threshold: options.threshold ?? 0.18,
        rootMargin: options.rootMargin ?? '0px 0px -8% 0px',
      },
    )

    if (el.value) {
      observer.observe(el.value)
    }
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })

  return { el, inView }
}
