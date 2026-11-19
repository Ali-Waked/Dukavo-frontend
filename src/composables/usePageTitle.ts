import { computed, watch } from 'vue'
import type { Ref } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { currentLocale } from '@/i18n'
import { resolveBreadcrumb, resolveDocumentTitle, resolveRouteTitle } from '@/lib/routeTitle'

export function usePageTitle(route: RouteLocationNormalizedLoaded | Ref<RouteLocationNormalizedLoaded>) {
  const routeRef = 'value' in route ? route : undefined
  const resolveRoute = () => (routeRef ? routeRef.value : (route as RouteLocationNormalizedLoaded))

  const title = computed(() => resolveRouteTitle(resolveRoute()))
  const breadcrumb = computed(() => resolveBreadcrumb(resolveRoute()))

  return { title, breadcrumb }
}

export function syncDocumentTitle(router: Router): void {
  watch(
    [router.currentRoute, currentLocale],
    ([route]) => {
      document.title = resolveDocumentTitle(route)

      // Pages that call `useSeo` refine this value themselves; this is the
      // default for screens that only carry a route meta title.
      let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
      if (!robots) {
        robots = document.createElement('meta')
        robots.setAttribute('name', 'robots')
        document.head.appendChild(robots)
      }
      const noindex = (route.meta as { noindex?: boolean }).noindex === true
      robots.setAttribute('content', noindex ? 'noindex, nofollow' : 'index, follow')
    },
    { immediate: true },
  )
}
