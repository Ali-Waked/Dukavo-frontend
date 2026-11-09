/**
 * Automation rules, the platform template library and execution history.
 *
 * The server owns the trigger/field/action catalogue and returns it from the
 * meta endpoint. These types mirror only the closed vocabulary; the editor
 * renders its controls from the returned definitions so a newly supported
 * field does not require a second frontend release.
 */

export type AutomationRuleStatus = 'active' | 'paused'

export type AutomationRunStatus = 'running' | 'completed' | 'partial' | 'failed' | 'skipped'

export type AutomationRunLogLevel = 'debug' | 'info' | 'warning' | 'error'

export type AutomationTaskStatus = 'open' | 'completed' | 'dismissed'

export type AutomationActionType =
  | 'notify_team'
  | 'create_task'
  | 'propose_ai_action'
  | 'send_customer_email'
  | 'send_customer_whatsapp'

export type AutomationTaskPriority = 'low' | 'normal' | 'high' | 'urgent'

export type AutomationTrigger =
  | 'order.created'
  | 'order.status_changed'
  | 'order.paid'
  | 'order.delivered'
  | 'order.abandoned'
  | 'inventory.low_stock'
  | 'inventory.out_of_stock'
  | 'inventory.restocked'
  | 'conversation.message_received'
  | 'conversation.assigned'
  | 'recovery.opportunity_detected'
  | 'customer.created'
  | 'schedule.daily'
  | 'schedule.weekly'

export type AutomationTemplateStatus = 'draft' | 'active' | 'archived'

export type AutomationInstallationStatus = 'installed' | 'removed'

export type AutomationConfigurationType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'select'

export type AutomationConditionValue = string | number | boolean | null | Array<string | number>

export interface AutomationCondition {
  field: string
  operator: string
  value?: AutomationConditionValue
}

export interface AutomationActionConfig {
  message?: string
  subject?: string
  body?: string
  title?: string
  description?: string | null
  priority?: AutomationTaskPriority
  assigned_to?: number | string | null
  due_in_days?: number | string | null
  action_type?: string
  summary?: string | null
  payload?: Record<string, unknown>
}

export interface AutomationAction {
  type: AutomationActionType
  config: AutomationActionConfig
}

export interface AutomationRule {
  id: number
  store_id: number | null
  name: string
  description: string | null
  status: AutomationRuleStatus
  status_label: string
  automation_template_id: number | null
  template_version: string | null
  configuration: Record<string, unknown>
  template_customized: boolean
  installed_at: string | null
  enabled_at: string | null
  trigger: AutomationTrigger
  trigger_label: string
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  cooldown_seconds: number
  run_count: number
  last_triggered_at: string | null
  store?: { id: number; name: string } | null
  creator?: { id: number; name: string } | null
  latest_run?: AutomationRun | null
  created_at: string | null
  updated_at: string | null
}

export interface AutomationRunAction {
  index: number
  type: string
  status: 'completed' | 'failed' | 'skipped'
  summary: string
  data?: Record<string, unknown>
}

export interface AutomationRunLog {
  id: number
  level: AutomationRunLogLevel
  message: string
  context: Record<string, unknown>
  created_at: string | null
}

export interface AutomationRun {
  id: number
  automation_rule_id: number
  trigger: AutomationTrigger
  trigger_label: string
  event_key: string
  status: AutomationRunStatus
  status_label: string
  source: string | null
  attempts: number
  matched: boolean
  context: Record<string, unknown>
  actions: AutomationRunAction[]
  error: string | null
  duration_ms: number | null
  started_at: string | null
  queued_at: string | null
  finished_at: string | null
  created_at: string | null
  logs?: AutomationRunLog[]
  rule?: { id: number; name: string; automation_template_id: number | null } | null
}

export interface AutomationTask {
  id: number
  automation_rule_id: number
  automation_run_id: number | null
  store_id: number | null
  assigned_to: number | null
  created_by: number | null
  completed_by: number | null
  title: string
  description: string | null
  priority: AutomationTaskPriority
  status: AutomationTaskStatus
  status_label: string
  entity_type: string | null
  entity_id: number | null
  metadata: Record<string, unknown>
  due_at: string | null
  completed_at: string | null
  rule?: { id: number; name: string } | null
  store?: { id: number; name: string } | null
  assignee?: { id: number; name: string } | null
  creator?: { id: number; name: string } | null
  completer?: { id: number; name: string } | null
  created_at: string | null
  updated_at: string | null
}

export interface AutomationFieldOption {
  value: string
  label: string
}

export interface AutomationTriggerField {
  key: string
  label: string
  type: 'string' | 'number'
  options?: AutomationFieldOption[]
}

export interface AutomationTriggerDefinition {
  key: AutomationTrigger
  label: string
  description?: string
  category?: string
  scheduled?: boolean
  available?: boolean
  availability_reason?: string | null
  fields: AutomationTriggerField[]
}

export interface AutomationOperatorDefinition {
  value: string
  label: string
  multiple: boolean
  needs_value: boolean
}

export interface AutomationActionField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'select' | 'json'
  required: boolean
  options?: AutomationFieldOption[]
}

export interface AutomationActionDefinition {
  key: AutomationActionType
  label: string
  description: string
  category?: string
  risk?: string
  available?: boolean
  availability_reason?: string | null
  config_fields: AutomationActionField[]
}

export interface AutomationAiActionType {
  action_type: string
  permission: string
  classification: string
  classification_label: string
}

export interface AutomationMeta {
  triggers: AutomationTriggerDefinition[]
  operators: AutomationOperatorDefinition[]
  actions: AutomationActionDefinition[]
  task_priorities: AutomationTaskPriority[]
  ai_action_types: AutomationAiActionType[]
}

/* ------------------------------------------------------- template library */

export interface AutomationConfigurationField {
  key: string
  label: string
  type: AutomationConfigurationType
  required?: boolean
  default?: string | number | boolean | null
  options?: AutomationFieldOption[]
  help?: string | null
  min?: number | null
  max?: number | null
}

export interface AutomationTemplateVersion {
  id: number
  version: string
  name: string
  description: string
  category: string
  trigger: AutomationTrigger
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  configuration_schema: AutomationConfigurationField[]
  checksum: string | null
  changelog: string | null
  created_at: string | null
}

export interface AutomationTemplateInstallationSummary {
  id: number
  automation_rule_id: number
  store_id: number | null
  scope_key: string
  status: AutomationInstallationStatus
  installed_version: string
  current_version: string
  update_available: boolean
  template_customized: boolean
  installed_at: string | null
  enabled_at: string | null
}

export interface AutomationTemplate {
  id: number
  key: string
  name: string
  description: string | null
  category: string
  trigger: AutomationTrigger
  trigger_label: string
  trigger_category: string
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  configuration_schema: AutomationConfigurationField[]
  icon: string | null
  status: AutomationTemplateStatus
  status_label: string
  current_version: string
  sort_order: number
  installations_count?: number
  installation: AutomationTemplateInstallationSummary | null
  versions?: AutomationTemplateVersion[]
  created_at: string | null
  updated_at: string | null
}

export interface AutomationInstallationEvent {
  id: number
  type: string
  metadata: Record<string, unknown>
  actor: { id: number; name: string } | null
  created_at: string | null
}

export interface AutomationInstallation {
  id: number
  automation_template_id: number
  automation_rule_id: number
  store_id: number | null
  scope_key: string
  status: AutomationInstallationStatus
  status_label: string
  installed_version: string
  template_customized: boolean
  configuration: Record<string, unknown>
  installed_at: string | null
  enabled_at: string | null
  last_synced_at: string | null
  template: {
    id: number
    key: string
    name: string
    description: string | null
    category: string
    icon: string | null
    trigger: AutomationTrigger
    trigger_label: string
    current_version: string
    configuration_schema: AutomationConfigurationField[]
  } | null
  rule: {
    id: number
    name: string
    status: AutomationRuleStatus
    status_label: string
    run_count: number
    last_triggered_at: string | null
  } | null
  store: { id: number; name: string } | null
  installer: { id: number; name: string } | null
  update_preview: AutomationUpdatePreview | null
  events?: AutomationInstallationEvent[]
  created_at: string | null
  updated_at: string | null
}

export interface AutomationUpdatePreview {
  available: boolean
  installed_version?: string
  current_version?: string
  customized?: boolean
  changelog?: string | null
  definition?: {
    name: string
    description: string
    trigger: AutomationTrigger
    conditions: AutomationCondition[]
    actions: AutomationAction[]
  }
}
