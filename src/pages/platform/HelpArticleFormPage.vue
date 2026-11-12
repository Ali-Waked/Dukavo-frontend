<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Archive, ArchiveRestore, Eye, LoaderCircle, Rocket } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { useSlugAvailability } from '@/composables/useSlugAvailability'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import ImageUpload from '@/components/ui/ImageUpload.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import RichTextEditor from '@/components/ui/RichTextEditor.vue'
import {
  archiveHelpArticle,
  checkHelpArticleSlug,
  createHelpArticle,
  fetchHelpArticle,
  fetchHelpArticles,
  fetchHelpCategories,
  fetchHelpTags,
  publishHelpArticle,
  restoreHelpArticle,
  unpublishHelpArticle,
  updateHelpArticle,
  uploadHelpContentImage,
} from '@/services/platformHelpService'
import type {
  HelpArticleListRecord,
  HelpArticlePayload,
  HelpArticleRecord,
  HelpArticleStatus,
  HelpArticleVisibility,
  HelpCategoryRecord,
  HelpTagRecord,
} from '@/types/help'

/**
 * Author or revise one Help Center article.
 *
 * Create and edit share the page, like the newsletter form: the fields are
 * identical and only the initial read and endpoint differ. The editorial
 * state changes through named actions alongside the form (and on the list
 * page), because a publish decision deserves its own request in the audit
 * trail rather than a quiet field edit.
 *
 * Related articles and tags are picked from the managed lists, not typed
 * freehand, so a link can never name something that does not exist.
 */

const { t } = useI18n()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const editingId = ref<number | null>(null)
const loading = ref(false)
const saving = ref(false)
const transitioning = ref(false)

/* ------------------------------------------------------------- content */

const title = ref('')
const slug = ref('')
const slugEdited = ref(false)
const excerpt = ref('')
const body = ref('')

const activeLanguage = ref<'en' | 'ar'>('en')
const titleAr = ref('')
const excerptAr = ref('')
const bodyAr = ref('')

const coverFile = ref<File | null>(null)
const removeCover = ref(false)
const currentCoverUrl = ref<string | null>(null)
const videoUrl = ref('')

/* ------------------------------------------------------------ settings */

const categoryId = ref('')
const status = ref<HelpArticleStatus>('draft')
const visibility = ref<HelpArticleVisibility>('public')
const isFeatured = ref(false)
const sortOrder = ref('0')
const tagIds = ref<number[]>([])
const relatedIds = ref<number[]>([])

const metaTitle = ref('')
const metaDescription = ref('')
const metaKeywords = ref('')

const metaTitleAr = ref('')
const metaDescriptionAr = ref('')

const currentStatus = ref<HelpArticleStatus>('draft')

const formError = ref<string | null>(null)
const titleError = ref<string | null>(null)
const slugError = ref<string | null>(null)
const bodyError = ref<string | null>(null)
const excerptError = ref<string | null>(null)
const coverError = ref<string | null>(null)
const categoryError = ref<string | null>(null)
const videoError = ref<string | null>(null)
const titleArError = ref<string | null>(null)
const bodyArError = ref<string | null>(null)
const excerptArError = ref<string | null>(null)

/* ------------------------------------------------------- picker sources */

const categories = ref<HelpCategoryRecord[]>([])
const tags = ref<HelpTagRecord[]>([])
const pickableArticles = ref<HelpArticleListRecord[]>([])

const tagFilter = ref('')
const relatedFilter = ref('')

const categoryOptions = computed(() =>
  categories.value.map((category) => ({
    value: String(category.id),
    label: category.is_active ? category.name : `${category.name} (${t('content.hidden')})`,
  })),
)

const statusOptions = computed<Array<{ value: HelpArticleStatus; label: string }>>(() => [
  { value: 'draft', label: t('helpCenter.statusDraft') },
  { value: 'in_review', label: t('helpCenter.statusInReview') },
  { value: 'published', label: t('helpCenter.statusPublished') },
])

const visibilityOptions = computed<Array<{ value: HelpArticleVisibility; label: string }>>(() => [
  { value: 'public', label: t('helpCenter.visibilityPublic') },
  { value: 'authenticated', label: t('helpCenter.visibilityAuthenticated') },
  { value: 'merchants', label: t('helpCenter.visibilityMerchants') },
  { value: 'platform', label: t('helpCenter.visibilityPlatform') },
])

const visibleTags = computed(() => {
  const needle = tagFilter.value.trim().toLowerCase()
  if (needle === '') return tags.value
  return tags.value.filter(
    (tag) =>
      tag.name.toLowerCase().includes(needle)
      || (tag.name_ar ?? '').toLowerCase().includes(needle),
  )
})

const visibleRelated = computed(() => {
  const needle = relatedFilter.value.trim().toLowerCase()
  const base = pickableArticles.value.filter((article) => article.id !== editingId.value)
  if (needle === '') return base
  return base.filter(
    (article) =>
      article.title.toLowerCase().includes(needle)
      || (article.title_ar ?? '').toLowerCase().includes(needle),
  )
})

const maxRelatedReached = computed(() => relatedIds.value.length >= 10)
const maxTagsReached = computed(() => tagIds.value.length >= 20)

async function loadPickerSources(): Promise<void> {
  try {
    const collectedCategories: HelpCategoryRecord[] = []
    for (let page = 1; page <= 20; page += 1) {
      const result = await fetchHelpCategories({ page, per_page: 100 })
      collectedCategories.push(...result.data)
      if (result.meta.current_page >= result.meta.last_page) break
    }
    categories.value = collectedCategories

    const collectedTags: HelpTagRecord[] = []
    for (let page = 1; page <= 20; page += 1) {
      const result = await fetchHelpTags({ page, per_page: 100 })
      collectedTags.push(...result.data)
      if (result.meta.current_page >= result.meta.last_page) break
    }
    tags.value = collectedTags

    // A generous first page covers the curated catalogue; the picker filters
    // client-side so choosing related reading never needs another request.
    const articles = await fetchHelpArticles({ page: 1, per_page: 100 })
    pickableArticles.value = articles.data
  } catch {
    // A failed picker source leaves the picker empty; the article form stays
    // usable and the save still validates on the server.
  }
}

/* ---------------------------------------------------------------- slug */

const { state: slugState } = useSlugAvailability(slug, checkHelpArticleSlug, {
  ignore: editingId,
})

const isEdit = computed(() => editingId.value !== null)
const pageTitle = computed(() =>
  isEdit.value ? t('helpCenter.editArticle') : t('helpCenter.createArticle'),
)

const slugHint = computed<string | null>(() => {
  switch (slugState.value) {
    case 'checking':
      return t('slug.checking')
    case 'available':
      return t('slug.available')
    case 'taken':
      return t('slug.taken')
    default:
      if (!titleIsLatin.value && slug.value.trim() === '') {
        return t('helpCenter.slugRequiredHint')
      }
      return t('slug.autoHint')
  }
})

const titleIsLatin = computed(() => /^[\x00-\x7F]*$/.test(title.value))

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function onSlugInput(value: string): void {
  slugEdited.value = true
  slug.value = value
}

/* --------------------------------------------------- picker interactions */

function toggleTag(id: number): void {
  const index = tagIds.value.indexOf(id)
  if (index === -1) {
    if (tagIds.value.length >= 20) return
    tagIds.value.push(id)
    return
  }
  tagIds.value.splice(index, 1)
}

function toggleRelated(id: number): void {
  const index = relatedIds.value.indexOf(id)
  if (index === -1) {
    if (relatedIds.value.length >= 10) return
    relatedIds.value.push(id)
    return
  }
  relatedIds.value.splice(index, 1)
}

watch(title, (value) => {
  if (slugEdited.value) return
  slug.value = /^[\x00-\x7F]*$/.test(value) ? slugify(value) : ''
})

/* --------------------------------------------------------------- state */

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function populate(article: HelpArticleRecord): void {
  title.value = article.title
  slug.value = article.slug
  slugEdited.value = true
  excerpt.value = article.excerpt ?? ''
  body.value = article.body
  titleAr.value = article.title_ar ?? ''
  excerptAr.value = article.excerpt_ar ?? ''
  bodyAr.value = article.body_ar ?? ''
  currentCoverUrl.value = article.cover_image_url
  videoUrl.value = article.video_url ?? ''
  categoryId.value = article.category_id === null ? '' : String(article.category_id)
  status.value = article.status
  currentStatus.value = article.status
  visibility.value = article.visibility
  isFeatured.value = article.is_featured
  sortOrder.value = String(article.sort_order)
  tagIds.value = (article.tags ?? []).map((tag) => tag.id)
  relatedIds.value = [...(article.related_article_ids ?? [])]
  metaTitle.value = article.meta_title ?? ''
  metaDescription.value = article.meta_description ?? ''
  metaKeywords.value = article.meta_keywords ?? ''
  metaTitleAr.value = article.meta_title_ar ?? ''
  metaDescriptionAr.value = article.meta_description_ar ?? ''
}

async function load(): Promise<void> {
  const id = Number(route.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    void router.replace({ name: 'platform.help-center.articles' })
    return
  }

  editingId.value = id
  loading.value = true
  try {
    populate(await fetchHelpArticle(id))
  } catch (caught) {
    toast.error(errorMessage(caught))
    void router.replace({ name: 'platform.help-center.articles' })
  } finally {
    loading.value = false
  }
}

/* --------------------------------------------------------------- save */

function clearErrors(): void {
  formError.value = null
  titleError.value = null
  slugError.value = null
  bodyError.value = null
  excerptError.value = null
  coverError.value = null
  categoryError.value = null
  videoError.value = null
  titleArError.value = null
  bodyArError.value = null
  excerptArError.value = null
}

function isBlankHtml(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === ''
}

function validate(): boolean {
  clearErrors()

  if (title.value.trim() === '') {
    titleError.value = t('validation.required')
  }

  if (!titleIsLatin.value && slug.value.trim() === '') {
    slugError.value = t('helpCenter.slugRequiredHint')
  } else if (slugState.value === 'taken') {
    slugError.value = t('slug.taken')
  }

  if (isBlankHtml(body.value)) {
    bodyError.value = t('validation.required')
  }

  if (categoryId.value === '') {
    categoryError.value = t('validation.required')
  }

  return (
    titleError.value === null
    && slugError.value === null
    && bodyError.value === null
    && categoryError.value === null
  )
}

function showFormError(caught: unknown): void {
  if (caught instanceof ApiError && caught.fields) {
    const fields = caught.fields

    titleError.value = fields['title']?.[0] ?? null
    slugError.value = fields['slug']?.[0] ?? null
    bodyError.value = fields['body']?.[0] ?? null
    excerptError.value = fields['excerpt']?.[0] ?? null
    coverError.value = fields['cover_image']?.[0] ?? null
    categoryError.value = fields['category_id']?.[0] ?? null
    videoError.value = fields['video_url']?.[0] ?? null
    titleArError.value = fields['title_ar']?.[0] ?? null
    bodyArError.value = fields['body_ar']?.[0] ?? null
    excerptArError.value = fields['excerpt_ar']?.[0] ?? null

    const handled = [
      titleError,
      slugError,
      bodyError,
      excerptError,
      coverError,
      categoryError,
      videoError,
      titleArError,
      bodyArError,
      excerptArError,
    ].some((field) => field.value !== null)

    if (!handled) {
      formError.value = caught.message || t('error.title')
    }
    return
  }

  formError.value = errorMessage(caught)
}

function buildPayload(): HelpArticlePayload {
  return {
    category_id: Number(categoryId.value),
    title: title.value.trim(),
    title_ar: titleAr.value.trim() || null,
    slug: slug.value.trim() || null,
    excerpt: excerpt.value.trim() || null,
    excerpt_ar: excerptAr.value.trim() || null,
    body: body.value,
    body_ar: isBlankHtml(bodyAr.value) ? null : bodyAr.value,
    video_url: videoUrl.value.trim() || null,
    status: status.value,
    visibility: visibility.value,
    is_featured: isFeatured.value,
    sort_order: Number(sortOrder.value) || 0,
    meta_title: metaTitle.value.trim() || null,
    meta_title_ar: metaTitleAr.value.trim() || null,
    meta_description: metaDescription.value.trim() || null,
    meta_description_ar: metaDescriptionAr.value.trim() || null,
    meta_keywords: metaKeywords.value.trim() || null,
    tags: tagIds.value,
    related_article_ids: relatedIds.value,
    cover_image: coverFile.value,
    remove_cover: removeCover.value,
  }
}

async function submit(): Promise<void> {
  if (!validate()) return

  saving.value = true
  try {
    if (editingId.value !== null) {
      await updateHelpArticle(editingId.value, buildPayload())
      toast.success(t('helpCenter.articleSaved'))
    } else {
      const created = await createHelpArticle(buildPayload())
      toast.success(t('helpCenter.articleCreated'))
      void router.replace({ name: 'platform.help-center.articles.edit', params: { id: created.id } })
      return
    }
    await load()
  } catch (caught) {
    showFormError(caught)
  } finally {
    saving.value = false
  }
}

function cancel(): void {
  void router.push({ name: 'platformHelpArticles' })
}

/* ------------------------------------------------ editorial transitions */

const statusLabels = computed<Record<string, string>>(() => ({
  draft: t('helpCenter.statusDraft'),
  in_review: t('helpCenter.statusInReview'),
  published: t('helpCenter.statusPublished'),
  archived: t('helpCenter.statusArchived'),
}))

async function runTransition(
  action: (id: number) => Promise<HelpArticleRecord>,
  messageKey: 'helpCenter.articlePublished' | 'helpCenter.articleUnpublished' | 'helpCenter.articleArchived' | 'helpCenter.articleRestored',
): Promise<void> {
  if (editingId.value === null || transitioning.value) return

  transitioning.value = true
  try {
    const updated = await action(editingId.value)
    currentStatus.value = updated.status
    status.value = updated.status === 'archived' ? 'draft' : updated.status
    toast.success(t(messageKey))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    transitioning.value = false
  }
}

/** The live public page, only when the article is actually out. */
const publicHref = computed(
  () =>
    currentStatus.value === 'published' && slug.value.trim() !== ''
      ? `/help/articles/${slug.value}`
      : null,
)

/* ------------------------------------------------------------ images */

/** Inline images are uploaded before save; the body only stores their URL. */
async function uploadContentImage(file: File): Promise<string> {
  const uploaded = await uploadHelpContentImage(file)

  return uploaded.url
}

onMounted(() => {
  void loadPickerSources()
  if (route.params.id) {
    void load()
  }
})
</script>

<template>
  <div class="space-y-5">
    <div>
      <BaseButton variant="ghost" size="sm" :icon="ArrowLeft" @click="cancel">
        {{ t('helpCenter.backToArticles') }}
      </BaseButton>
    </div>

    <PageHeader :title="pageTitle" :description="t('helpCenter.formSubtitle')" />

    <div v-if="loading" class="surface flex items-center justify-center gap-2 p-16 text-muted">
      <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
      <span>{{ t('state.loading') }}</span>
    </div>

    <form v-else class="space-y-5" @submit.prevent="submit">
      <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
        {{ formError }}
      </BaseAlert>

      <div class="grid gap-5 lg:grid-cols-3">
        <div class="space-y-5 lg:col-span-2">
          <div class="surface space-y-4 p-5">
            <div
              class="inline-flex rounded-lg border border-line bg-inset p-0.5"
              role="tablist"
              :aria-label="t('helpCenter.languageTabs')"
            >
              <button
                v-for="language in (['en', 'ar'] as const)"
                :key="language"
                type="button"
                role="tab"
                :aria-selected="activeLanguage === language"
                class="rounded-md px-3 py-1.5 text-small font-medium transition"
                :class="activeLanguage === language ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
                @click="activeLanguage = language"
              >
                {{ language === 'en' ? t('helpCenter.englishTab') : t('helpCenter.arabicTab') }}
              </button>
            </div>

            <template v-if="activeLanguage === 'en'">
              <BaseInput
                v-model="title"
                :label="t('helpCenter.titleField')"
                :error="titleError"
                :placeholder="t('helpCenter.titlePlaceholder')"
                maxlength="200"
                required
              />

              <BaseTextarea
                v-model="excerpt"
                :label="t('helpCenter.excerptField')"
                :error="excerptError"
                :hint="t('helpCenter.excerptHint')"
                :placeholder="t('helpCenter.excerptPlaceholder')"
                :rows="2"
                :maxlength="320"
              />

              <RichTextEditor
                v-model="body"
                :label="t('helpCenter.bodyField')"
                :error="bodyError"
                :placeholder="t('helpCenter.bodyPlaceholder')"
                :upload-image="uploadContentImage"
                required
              />
            </template>

            <template v-else>
              <p class="rounded-lg bg-inset px-3 py-2 text-small text-muted" dir="rtl">
                {{ t('helpCenter.arabicHint') }}
              </p>

              <BaseInput
                v-model="titleAr"
                :label="t('helpCenter.titleFieldAr')"
                :error="titleArError"
                :placeholder="t('helpCenter.titlePlaceholderAr')"
                maxlength="200"
                dir="rtl"
              />

              <BaseTextarea
                v-model="excerptAr"
                :label="t('helpCenter.excerptFieldAr')"
                :error="excerptArError"
                :placeholder="t('helpCenter.excerptPlaceholderAr')"
                :rows="2"
                :maxlength="320"
                dir="rtl"
              />

              <RichTextEditor
                v-model="bodyAr"
                :label="t('helpCenter.bodyFieldAr')"
                :error="bodyArError"
                :placeholder="t('helpCenter.bodyPlaceholderAr')"
                :upload-image="uploadContentImage"
                dir="rtl"
              />
            </template>

            <BaseInput
              :model-value="slug"
              :label="t('common.slug')"
              :error="slugError"
              :hint="slugHint ?? undefined"
              :placeholder="t('helpCenter.slugPlaceholder')"
              @update:model-value="onSlugInput"
            />

            <BaseInput
              v-model="videoUrl"
              :label="t('helpCenter.videoField')"
              :error="videoError"
              :hint="t('helpCenter.videoHint')"
              :placeholder="t('helpCenter.videoPlaceholder')"
              maxlength="255"
            />
          </div>

          <div class="surface space-y-4 p-5">
            <div>
              <h2 class="text-sm font-semibold text-ink">{{ t('helpCenter.tagsSection') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('helpCenter.tagsSectionHint') }}</p>

              <div
                v-if="tags.length > 6"
                class="mt-3 flex flex-wrap items-center gap-2"
              >
                <BaseInput
                  v-model="tagFilter"
                  class="min-w-44 flex-1"
                  type="search"
                  :placeholder="t('helpCenter.filterTags')"
                />
              </div>

              <div v-if="visibleTags.length === 0" class="mt-3 text-small text-subtle">
                {{ t('helpCenter.noTags') }}
              </div>

              <div v-else class="mt-3 flex max-h-40 flex-wrap gap-2 overflow-auto">
                <label
                  v-for="tag in visibleTags"
                  :key="tag.id"
                  class="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-small transition"
                  :class="tagIds.includes(tag.id) ? 'border-brand-700 bg-brand-soft text-brand-ink' : 'border-line bg-surface text-muted hover:text-ink'"
                >
                  <input
                    type="checkbox"
                    class="accent-brand-700"
                    :checked="tagIds.includes(tag.id)"
                    :disabled="!tagIds.includes(tag.id) && maxTagsReached"
                    @change="toggleTag(tag.id)"
                  />
                  {{ tag.name }}
                </label>
              </div>

              <p v-if="maxTagsReached" class="mt-2 text-caption text-subtle">
                {{ t('helpCenter.tagsLimit') }}
              </p>
            </div>

            <div class="border-t border-line pt-4">
              <h2 class="text-sm font-semibold text-ink">{{ t('helpCenter.relatedSection') }}</h2>
              <p class="mt-0.5 text-small text-muted">{{ t('helpCenter.relatedSectionHint') }}</p>

              <div
                v-if="pickableArticles.length > 6"
                class="mt-3 flex flex-wrap items-center gap-2"
              >
                <BaseInput
                  v-model="relatedFilter"
                  class="min-w-44 flex-1"
                  type="search"
                  :placeholder="t('helpCenter.filterRelated')"
                />
              </div>

              <div v-if="visibleRelated.length === 0" class="mt-3 text-small text-subtle">
                {{ t('helpCenter.noRelated') }}
              </div>

              <ul v-else class="mt-3 max-h-56 space-y-1 overflow-auto">
                <li v-for="article in visibleRelated" :key="article.id">
                  <label
                    class="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-small transition hover:bg-surface-2"
                  >
                    <input
                      type="checkbox"
                      class="accent-brand-700"
                      :checked="relatedIds.includes(article.id)"
                      :disabled="!relatedIds.includes(article.id) && maxRelatedReached"
                      @change="toggleRelated(article.id)"
                    />
                    <span class="min-w-0 flex-1 truncate text-ink">{{ article.title }}</span>
                    <span class="text-subtle">
                      {{ statusLabels[article.status] ?? article.status }}
                    </span>
                  </label>
                </li>
              </ul>

              <p v-if="maxRelatedReached" class="mt-2 text-caption text-subtle">
                {{ t('helpCenter.relatedLimit') }}
              </p>
            </div>
          </div>

          <div class="surface space-y-4 p-5">
            <h2 class="text-sm font-semibold text-ink">{{ t('helpCenter.seo') }}</h2>

            <BaseInput
              v-model="metaTitle"
              :label="t('helpCenter.metaTitle')"
              :placeholder="t('helpCenter.metaTitlePlaceholder')"
              maxlength="200"
            />

            <BaseTextarea
              v-model="metaDescription"
              :label="t('helpCenter.metaDescription')"
              :placeholder="t('helpCenter.metaDescriptionPlaceholder')"
              :rows="3"
              :maxlength="320"
            />

            <BaseInput
              v-model="metaKeywords"
              :label="t('helpCenter.metaKeywords')"
              :hint="t('helpCenter.metaKeywordsHint')"
              :placeholder="t('helpCenter.metaKeywordsPlaceholder')"
              maxlength="500"
            />

            <div class="border-t border-line pt-4">
              <h3 class="text-sm font-semibold text-ink">{{ t('helpCenter.seoArabic') }}</h3>

              <BaseInput
                v-model="metaTitleAr"
                :label="t('helpCenter.metaTitleAr')"
                :placeholder="t('helpCenter.metaTitlePlaceholderAr')"
                maxlength="200"
                dir="rtl"
                class="mt-3"
              />

              <BaseTextarea
                v-model="metaDescriptionAr"
                :label="t('helpCenter.metaDescriptionAr')"
                :placeholder="t('helpCenter.metaDescriptionPlaceholderAr')"
                :rows="3"
                :maxlength="320"
                dir="rtl"
                class="mt-3"
              />
            </div>
          </div>
        </div>

        <div class="space-y-5">
          <div class="surface space-y-4 p-5">
            <BaseSelect
              v-model="categoryId"
              :label="t('helpCenter.categoryName')"
              :options="categoryOptions"
              :error="categoryError"
              required
            />

            <BaseSelect
              v-model="status"
              :label="t('common.status')"
              :options="statusOptions"
            />

            <BaseSelect
              v-model="visibility"
              :label="t('helpCenter.visibilityField')"
              :options="visibilityOptions"
            />

            <BaseInput v-model="sortOrder" type="number" min="0" :label="t('helpCenter.orderField')" />

            <BaseSwitch v-model="isFeatured" :label="t('helpCenter.featuredField')" />
          </div>

          <div class="surface space-y-4 p-5">
            <ImageUpload
              v-model:file="coverFile"
              v-model:remove="removeCover"
              :current-url="currentCoverUrl"
              :label="t('helpCenter.cover')"
              :error="coverError"
              :hint="t('helpCenter.coverHint')"
            />
          </div>

          <div v-if="isEdit" class="surface space-y-3 p-5">
            <h2 class="text-sm font-semibold text-ink">{{ t('helpCenter.editorialSection') }}</h2>

            <div class="flex items-center gap-2">
              <BaseBadge
                :tone="currentStatus === 'published' ? 'success' : currentStatus === 'archived' ? 'neutral' : 'warning'"
                dot
              >
                {{ statusLabels[currentStatus] ?? currentStatus }}
              </BaseBadge>
              <BaseButton
                v-if="publicHref"
                variant="ghost"
                size="sm"
                :icon="Eye"
                :to="publicHref"
                target="_blank"
              >
                {{ t('helpCenter.viewLive') }}
              </BaseButton>
            </div>

            <div class="flex flex-wrap gap-2">
              <BaseButton
                v-if="currentStatus !== 'published'"
                size="sm"
                variant="secondary"
                :icon="Rocket"
                :loading="transitioning"
                :disabled="transitioning"
                @click="runTransition(publishHelpArticle, 'helpCenter.articlePublished')"
              >
                {{ t('helpCenter.publish') }}
              </BaseButton>

              <BaseButton
                v-if="currentStatus === 'published'"
                size="sm"
                variant="secondary"
                :icon="Archive"
                :loading="transitioning"
                :disabled="transitioning"
                @click="runTransition(unpublishHelpArticle, 'helpCenter.articleUnpublished')"
              >
                {{ t('helpCenter.unpublish') }}
              </BaseButton>

              <BaseButton
                v-if="currentStatus !== 'archived'"
                size="sm"
                variant="secondary"
                :icon="Archive"
                :loading="transitioning"
                :disabled="transitioning"
                @click="runTransition(archiveHelpArticle, 'helpCenter.articleArchived')"
              >
                {{ t('helpCenter.archive') }}
              </BaseButton>

              <BaseButton
                v-if="currentStatus === 'archived'"
                size="sm"
                variant="secondary"
                :icon="ArchiveRestore"
                :loading="transitioning"
                :disabled="transitioning"
                @click="runTransition(restoreHelpArticle, 'helpCenter.articleRestored')"
              >
                {{ t('helpCenter.restore') }}
              </BaseButton>
            </div>

            <p class="text-small text-subtle">{{ t('helpCenter.restoreHint') }}</p>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2">
        <BaseButton variant="secondary" :disabled="saving" @click="cancel">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton type="submit" :loading="saving">
          {{ isEdit ? t('action.saveChanges') : t('action.create') }}
        </BaseButton>
      </div>
    </form>
  </div>
</template>
