import { api } from './client'

export type ComputerUseStatus = {
  platform: string
  supported: boolean
  python: {
    installed: boolean
    version: string | null
    path: string | null
  }
  venv: {
    created: boolean
    path: string
  }
  dependencies: {
    installed: boolean
    requirementsFound: boolean
  }
  permissions: {
    accessibility: boolean | null
    screenRecording: boolean | null
  }
}

export type SetupStep = {
  name: string
  ok: boolean
  message: string
}

export type SetupResult = {
  success: boolean
  steps: SetupStep[]
}

export type InstalledApp = {
  bundleId: string
  displayName: string
  path: string
}

export type AuthorizedApp = {
  bundleId: string
  displayName: string
  authorizedAt: string
}

export type ComputerUseConfig = {
  authorizedApps: AuthorizedApp[]
  grantFlags: {
    clipboardRead: boolean
    clipboardWrite: boolean
    systemKeyCombos: boolean
  }
}

export type ComputerUseRuntimeCommand =
  | 'check_permissions'
  | 'list_displays'
  | 'get_display_size'
  | 'screenshot'
  | 'resolve_prepare_capture'
  | 'zoom'
  | 'prepare_for_action'
  | 'preview_hide_set'
  | 'find_window_displays'
  | 'key'
  | 'hold_key'
  | 'type'
  | 'click'
  | 'drag'
  | 'move_mouse'
  | 'scroll'
  | 'mouse_down'
  | 'mouse_up'
  | 'cursor_position'
  | 'frontmost_app'
  | 'app_under_point'
  | 'list_installed_apps'
  | 'list_running_apps'
  | 'open_app'
  | 'read_clipboard'
  | 'write_clipboard'

export type ComputerUseRuntimeResponse<T> = {
  ok: true
  command: ComputerUseRuntimeCommand
  result: T
}

export type ComputerUseDisplay = {
  id: number
  displayId: number
  width: number
  height: number
  scaleFactor: number
  originX: number
  originY: number
  isPrimary: boolean
  name: string
  label: string
}

export type ComputerUseCursorPosition = {
  x: number
  y: number
}

export type ComputerUseFrontmostApp = {
  bundleId: string
  displayName: string
}

export type ComputerUseRunningApp = {
  bundleId: string
  displayName: string
}

export type ComputerUseScreenshotResult = {
  base64: string
  width: number
  height: number
  displayWidth: number
  displayHeight: number
  displayId: number
  originX: number
  originY: number
  display: ComputerUseDisplay
}

export const computerUseApi = {
  getStatus() {
    return api.get<ComputerUseStatus>('/api/computer-use/status')
  },
  runSetup() {
    return api.post<SetupResult>('/api/computer-use/setup', undefined, { timeout: 300_000 })
  },
  getInstalledApps() {
    return api.get<{ apps: InstalledApp[] }>('/api/computer-use/apps')
  },
  getAuthorizedApps() {
    return api.get<ComputerUseConfig>('/api/computer-use/authorized-apps')
  },
  setAuthorizedApps(config: Partial<ComputerUseConfig>) {
    return api.put<{ ok: true }>('/api/computer-use/authorized-apps', config)
  },
  openSettings(pane: 'Privacy_ScreenCapture' | 'Privacy_Accessibility') {
    return api.post<{ ok: true }>('/api/computer-use/open-settings', { pane })
  },
  runtime<T>(command: ComputerUseRuntimeCommand, payload?: Record<string, unknown>) {
    return api.post<ComputerUseRuntimeResponse<T>>('/api/computer-use/runtime', { command, payload })
  },
}
