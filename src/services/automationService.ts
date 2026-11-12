import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  AutomationAction,
  AutomationCondition,
  AutomationConfigurationField,
  AutomationInstallation,
  AutomationInstallationStatus,
  AutomationMeta,
  AutomationRule,
  AutomationRuleStatus,
  AutomationRun,
  AutomationRunStatus,
  AutomationTask,
  AutomationTaskStatus,
  AutomationTemplate,
  AutomationTemplateStatus,
  AutomationTemplateVersion,
  AutomationTrigger,
  AutomationUpdatePreview,
} from '@/types/automation'

export interface AutomationRulePayload {
  name: string
  description?: string | null
  status?: AutomationRuleStatus
  trigger: AutomationTrigger
  store_id?: number | null
  cooldown_seconds?: number
  conditions: AutomationCondition[]
  actions: AutomationAction[]
}

export interface AutomationRuleListParams {
  page?: number
  per_page?: number
  search?: string
  status?: AutomationRuleStatus | ''
  trigger?: AutomationTrigger | ''
  store_id?: number | ''
}

export interface AutomationRunListParams {
  page?: number
  per_page?: number
  automation_rule_id?: number
  status?: AutomationRunStatus | ''
  trigger?: AutomationTrigger | ''
}

export interface AutomationTaskListParams {
  page?: number
  per_page?: number
  mine?: boolean
  automation_rule_id?: number
  status?: AutomationTaskStatus | ''
  assigned_to?: number
}

export interface AutomationTemplateListParams {
  page?: number
  per_page?: number
  search?: string
  category?: string
  trigger?: AutomationTrigger | ''
  store_id?: number | ''
}

export interface AutomationInstallationListParams {
  page?: number
  per_page?: number
  store_id?: number | ''
  status?: AutomationInstallationStatus | ''
}

export interface AutomationTemplatePayload {
  key?: string
  name: string
  description: string
  category: string
  trigger: AutomationTrigger
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  configuration_schema: AutomationConfigurationField[]
  icon?: string | null
  sort_order?: number
  version?: string | null
  changelog?: string | null
}

export function fetchAutomationMeta(): Promise<AutomationMeta> {
  return api.get<AutomationMeta>('/tenant/automation/meta')
}

export function fetchAutomationRules(
  params: AutomationRuleListParams = {},
): Promise<Paginated<AutomationRule>> {
  return api.list<AutomationRule>('/tenant/automation/rules', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchAutomationRule(id: number): Promise<AutomationRule> {
  return api.get<AutomationRule>(`/tenant/automation/rules/${id}`)
}

export function createAutomationRule(payload: AutomationRulePayload): Promise<AutomationRule> {
  return api.post<AutomationRule>('/tenant/automation/rules', payload)
}

export function updateAutomationRule(
  id: number,
  payload: Partial<AutomationRulePayload>,
): Promise<AutomationRule> {
  return api.patch<AutomationRule>(`/tenant/automation/rules/${id}`, payload)
}

export function deleteAutomationRule(id: number): Promise<void> {
  return api.delete<void>(`/tenant/automation/rules/${id}`)
}

export function fetchAutomationRuns(
  params: AutomationRunListParams = {},
): Promise<Paginated<AutomationRun>> {
  return api.list<AutomationRun>('/tenant/automation/runs', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchAutomationRun(id: number): Promise<AutomationRun> {
  return api.get<AutomationRun>(`/tenant/automation/runs/${id}`)
}

export function retryAutomationRun(id: number): Promise<AutomationRun> {
  return api.post<AutomationRun>(`/tenant/automation/runs/${id}/retry`)
}

export function fetchAutomationTasks(
  params: AutomationTaskListParams = {},
): Promise<Paginated<AutomationTask>> {
  return api.list<AutomationTask>('/tenant/automation/tasks', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchAutomationTask(id: number): Promise<AutomationTask> {
  return api.get<AutomationTask>(`/tenant/automation/tasks/${id}`)
}

export function updateAutomationTask(
  id: number,
  status: AutomationTaskStatus,
): Promise<AutomationTask> {
  return api.patch<AutomationTask>(`/tenant/automation/tasks/${id}`, { status })
}

/* --------------------------------------------------------- template library */

export function fetchAutomationTemplates(
  params: AutomationTemplateListParams = {},
): Promise<Paginated<AutomationTemplate>> {
  return api.list<AutomationTemplate>('/tenant/automation/templates', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchAutomationTemplate(id: number): Promise<AutomationTemplate> {
  return api.get<AutomationTemplate>(`/tenant/automation/templates/${id}`)
}

export function installAutomationTemplate(
  id: number,
  payload: { store_id?: number | null; configuration?: Record<string, unknown> },
): Promise<AutomationInstallation> {
  return api.post<AutomationInstallation>(`/tenant/automation/templates/${id}/install`, payload)
}

export function fetchAutomationInstallations(
  params: AutomationInstallationListParams = {},
): Promise<Paginated<AutomationInstallation>> {
  return api.list<AutomationInstallation>('/tenant/automation/installations', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchAutomationInstallation(id: number): Promise<AutomationInstallation> {
  return api.get<AutomationInstallation>(`/tenant/automation/installations/${id}`)
}

export function updateAutomationInstallation(
  id: number,
  configuration: Record<string, unknown>,
): Promise<AutomationInstallation> {
  return api.patch<AutomationInstallation>(`/tenant/automation/installations/${id}`, {
    configuration,
  })
}

export function fetchAutomationInstallationPreview(id: number): Promise<AutomationUpdatePreview> {
  return api.get<AutomationUpdatePreview>(`/tenant/automation/installations/${id}/update-preview`)
}

export function applyAutomationInstallationUpdate(
  id: number,
  force = false,
): Promise<AutomationInstallation> {
  return api.post<AutomationInstallation>(`/tenant/automation/installations/${id}/apply-update`, {
    force,
  })
}

export function enableAutomationInstallation(id: number): Promise<AutomationInstallation> {
  return api.post<AutomationInstallation>(`/tenant/automation/installations/${id}/enable`)
}

export function disableAutomationInstallation(id: number): Promise<AutomationInstallation> {
  return api.post<AutomationInstallation>(`/tenant/automation/installations/${id}/disable`)
}

export function removeAutomationInstallation(id: number): Promise<void> {
  return api.delete<void>(`/tenant/automation/installations/${id}`)
}

/* --------------------------------------------------- platform authoring */

export interface PlatformAutomationTemplateListParams {
  page?: number
  per_page?: number
  search?: string
  status?: AutomationTemplateStatus | ''
  category?: string
  trigger?: AutomationTrigger | ''
}

export function fetchPlatformAutomationMeta(): Promise<AutomationMeta> {
  return api.get<AutomationMeta>('/platform/automation-templates/meta')
}

export function fetchPlatformAutomationTemplates(
  params: PlatformAutomationTemplateListParams = {},
): Promise<Paginated<AutomationTemplate>> {
  return api.list<AutomationTemplate>('/platform/automation-templates', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchPlatformAutomationTemplate(id: number): Promise<AutomationTemplate> {
  return api.get<AutomationTemplate>(`/platform/automation-templates/${id}`)
}

export function createPlatformAutomationTemplate(
  payload: AutomationTemplatePayload,
): Promise<AutomationTemplate> {
  return api.post<AutomationTemplate>('/platform/automation-templates', payload)
}

export function updatePlatformAutomationTemplate(
  id: number,
  payload: Partial<AutomationTemplatePayload>,
): Promise<AutomationTemplate> {
  return api.patch<AutomationTemplate>(`/platform/automation-templates/${id}`, payload)
}

export function deletePlatformAutomationTemplate(id: number): Promise<void> {
  return api.delete<void>(`/platform/automation-templates/${id}`)
}

export function publishPlatformAutomationTemplate(id: number): Promise<AutomationTemplate> {
  return api.post<AutomationTemplate>(`/platform/automation-templates/${id}/publish`)
}

export function archivePlatformAutomationTemplate(id: number): Promise<AutomationTemplate> {
  return api.post<AutomationTemplate>(`/platform/automation-templates/${id}/archive`)
}

export function restorePlatformAutomationTemplate(id: number): Promise<AutomationTemplate> {
  return api.post<AutomationTemplate>(`/platform/automation-templates/${id}/restore`)
}

export function fetchPlatformAutomationTemplateVersions(
  id: number,
): Promise<Paginated<AutomationTemplateVersion>> {
  return api.list<AutomationTemplateVersion>(`/platform/automation-templates/${id}/versions`)
}
