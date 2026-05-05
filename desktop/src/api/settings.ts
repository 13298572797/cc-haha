import { api } from './client'
import type { PermissionMode, UserSettings } from '../types/settings'

export const settingsApi = {
  getUser(options?: { includeSecrets?: boolean }) {
    const query = options?.includeSecrets ? '?includeSecrets=true' : ''
    return api.get<UserSettings>(`/api/settings/user${query}`)
  },

  updateUser(settings: Partial<UserSettings>) {
    return api.put<{ ok: true }>('/api/settings/user', settings)
  },

  getPermissionMode() {
    return api.get<{ mode: PermissionMode }>('/api/permissions/mode')
  },

  setPermissionMode(mode: PermissionMode) {
    return api.put<{ ok: true; mode: PermissionMode }>('/api/permissions/mode', { mode })
  },
}
