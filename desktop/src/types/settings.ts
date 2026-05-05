// Source: src/server/api/models.ts, src/server/api/settings.ts

export type ClawPermissionMode = 'read-only' | 'workspace-write' | 'danger-full-access' | 'prompt' | 'allow'
export type LegacyPermissionMode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions' | 'dontAsk'
export type PermissionMode = ClawPermissionMode | LegacyPermissionMode

export type EffortLevel = 'low' | 'medium' | 'high' | 'max'

export type ModelInfo = {
  id: string
  name: string
  description: string
  context: string
}

export type UserSettings = {
  model?: string
  modelContext?: string
  effort?: EffortLevel
  permissionMode?: PermissionMode
  [key: string]: unknown
}
