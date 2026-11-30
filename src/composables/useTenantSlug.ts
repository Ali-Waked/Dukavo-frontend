import { nextTick, ref, watch, type Ref } from 'vue'
import { useDebounce } from '@/composables/useDebounce'
import type { TenantSlugAvailability } from '@/services/platformService'
import {
  normaliseTenantSlug,
  tenantSlugCandidates,
  tenantSlugIssue,
} from '@/utils/tenantSlug'

export type TenantSlugState = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'

export interface UseTenantSlugOptions {
  name: Ref<string>
  slug: Ref<string>
  ignore: Ref<number | null>
  check: (slug: string, ignore?: number) => Promise<TenantSlugAvailability>
  delay?: number
}

export interface TenantSlugController {
  state: Ref<TenantSlugState>
  manual: Ref<boolean>
  markManual: () => void
  regenerate: () => void
  checkCurrent: () => void
  reset: () => void
}

/**
 * Tenant slug generation and live availability.
 *
 * The workspace name owns the slug until an operator edits it. Generated
 * candidates walk `base`, `base-2`, `base-3`… until the server reports a free
 * one. Every request is tagged so a slow answer cannot overwrite a newer name
 * or edit. The backend still performs the final unique check on save.
 */
export function useTenantSlug(options: UseTenantSlugOptions): TenantSlugController {
  const state = ref<TenantSlugState>('idle')
  const manual = ref(false)
  const debouncedName = useDebounce(options.name, options.delay ?? 350)
  const debouncedSlug = useDebounce(options.slug, options.delay ?? 350)

  let generationRequest = 0
  let checkRequest = 0
  let applyingAutoSlug = false

  async function checkCandidate(candidate: string, requestId: number): Promise<void> {
    const issue = tenantSlugIssue(candidate)

    if (issue !== null) {
      state.value = issue === 'empty' ? 'idle' : 'invalid'
      return
    }

    state.value = 'checking'

    try {
      const result = await options.check(candidate, options.ignore.value ?? undefined)

      if (requestId !== checkRequest) {
        return
      }

      state.value = result.available ? 'available' : 'taken'
    } catch {
      if (requestId !== checkRequest) {
        return
      }

      state.value = 'error'
    }
  }

  async function generateFromName(): Promise<void> {
    const requestId = ++generationRequest
    const base = normaliseTenantSlug(options.name.value)

    if (base === '') {
      applyingAutoSlug = true
      options.slug.value = ''
      state.value = 'idle'
      await nextTick()
      applyingAutoSlug = false
      return
    }

    state.value = 'checking'

    for (const candidate of tenantSlugCandidates(base)) {
      try {
        const result = await options.check(candidate, options.ignore.value ?? undefined)

        if (requestId !== generationRequest) {
          return
        }

        if (result.available) {
          applyingAutoSlug = true
          options.slug.value = candidate
          state.value = 'available'
          await nextTick()
          applyingAutoSlug = false
          return
        }
      } catch {
        if (requestId !== generationRequest) {
          return
        }

        state.value = 'error'
        return
      }
    }

    if (requestId === generationRequest) {
      state.value = 'taken'
    }
  }

  watch(debouncedName, () => {
    if (! manual.value) {
      void generateFromName()
    }
  })

  watch(debouncedSlug, (value) => {
    if (! manual.value || applyingAutoSlug) {
      return
    }

    void checkCandidate(value, ++checkRequest)
  })

  return {
    state,
    manual,
    markManual(): void {
      manual.value = true
    },
    regenerate(): void {
      manual.value = false
      checkRequest++
      void generateFromName()
    },
    checkCurrent(): void {
      void checkCandidate(options.slug.value, ++checkRequest)
    },
    reset(): void {
      generationRequest++
      checkRequest++
      manual.value = false
      state.value = 'idle'
    },
  }
}
