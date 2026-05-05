import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'

const desktopRoot = path.resolve(import.meta.dir, '..')
const srcTauriRoot = path.join(desktopRoot, 'src-tauri')
const targetDir = path.join(srcTauriRoot, 'target')
const workspaceRoot = path.resolve(desktopRoot, '..', '..')
const adapterRoot = path.join(workspaceRoot, 'claw-desktop-adapter')
const defaultAdapterUrl = 'http://127.0.0.1:3456'
const args = process.argv.slice(2)

const staleRoot = detectStaleTargetRoot()
if (staleRoot) {
  console.log(
    `[tauri-runner] detected stale Rust/Tauri target cache from ${staleRoot}, cleaning ${targetDir} ...`,
  )
  rmSync(targetDir, { recursive: true, force: true })
}

const env = {
  ...process.env,
  CARGO_TARGET_DIR: targetDir,
}

let managedAdapter: Bun.Subprocess | null = null
if (args[0] === 'dev') {
  const adapterUrl = await resolveDesktopServerUrl()
  if (adapterUrl) {
    env.CC_DESKTOP_SERVER_URL = adapterUrl
  }
}

const proc = Bun.spawn([process.execPath, 'x', 'tauri', ...args], {
  cwd: desktopRoot,
  env,
  stdin: 'inherit',
  stdout: 'inherit',
  stderr: 'inherit',
})

const exitCode = await proc.exited

if (managedAdapter) {
  managedAdapter.kill()
}

process.exit(exitCode)

async function resolveDesktopServerUrl() {
  const explicitUrl = process.env.CC_DESKTOP_SERVER_URL?.trim()
  if (explicitUrl) {
    const health = await getServerHealth(explicitUrl)
    if (!health.ok) {
      throw new Error(`explicit desktop server is not healthy at ${explicitUrl}`)
    }
    if (!health.compatible) {
      throw new Error(`explicit desktop server at ${explicitUrl} is an older incompatible adapter; restart it before launching Tauri`)
    }
    console.log(`[tauri-runner] using explicit desktop server ${explicitUrl}`)
    return explicitUrl
  }

  if (!existsSync(path.join(adapterRoot, 'src', 'index.ts'))) {
    console.log('[tauri-runner] claw-desktop-adapter not found, falling back to embedded desktop server')
    return null
  }

  const existingHealth = await getServerHealth(defaultAdapterUrl)
  if (existingHealth.ok && existingHealth.compatible) {
    console.log(`[tauri-runner] using existing claw-desktop-adapter at ${defaultAdapterUrl}`)
    return defaultAdapterUrl
  }
  if (existingHealth.ok && !existingHealth.compatible) {
    throw new Error(`existing claw-desktop-adapter at ${defaultAdapterUrl} is older than this desktop build; stop the old bun adapter process and launch again`)
  }

  console.log(`[tauri-runner] starting claw-desktop-adapter from ${adapterRoot}`)
  managedAdapter = Bun.spawn([process.execPath, 'run', 'src/index.ts'], {
    cwd: adapterRoot,
    env: {
      ...process.env,
    },
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  })

  const ready = await waitForHealth(defaultAdapterUrl, 20_000)
  if (!ready) {
    throw new Error(`claw-desktop-adapter did not become healthy at ${defaultAdapterUrl}`)
  }

  console.log(`[tauri-runner] claw-desktop-adapter is healthy at ${defaultAdapterUrl}`)
  return defaultAdapterUrl
}

function detectStaleTargetRoot() {
  const depFiles = [
    path.join(targetDir, 'debug', 'claude-code-desktop.d'),
    path.join(targetDir, 'release', 'claude-code-desktop.d'),
  ]

  for (const depFile of depFiles) {
    const mismatch = findMismatchedRoot(depFile)
    if (mismatch) {
      return mismatch
    }
  }

  return null
}

function findMismatchedRoot(depFile: string) {
  if (!existsSync(depFile)) {
    return null
  }

  const depText = readFileSync(depFile, 'utf8')
  const currentRoot = normalizePath(srcTauriRoot)
  const pathPattern = /([A-Za-z]:\\[^\r\n]*?\\src-tauri)/g

  for (const match of depText.matchAll(pathPattern)) {
    const candidate = normalizePath(match[1] ?? '')
    if (candidate && candidate !== currentRoot) {
      return match[1]
    }
  }

  return null
}

function normalizePath(value: string) {
  return path.normalize(value.replace(/\\ /g, ' ')).toLowerCase()
}

async function waitForHealth(serverUrl: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    const health = await getServerHealth(serverUrl)
    if (health.ok && health.compatible) {
      return true
    }
    await Bun.sleep(500)
  }

  return false
}

async function isServerHealthy(serverUrl: string) {
  const health = await getServerHealth(serverUrl)
  return health.ok && health.compatible
}

async function getServerHealth(serverUrl: string) {
  try {
    const response = await fetch(`${serverUrl}/health`, { cache: 'no-store' })
    if (!response.ok) {
      return { ok: false, compatible: false }
    }
    const health = await response.json().catch(() => null) as
      | { adapter?: string; features?: { safeSettingsEnv?: boolean; attachmentStaging?: boolean; teamPermissionBridge?: boolean } }
      | null
    if (health?.adapter !== 'claw-desktop-adapter') {
      return { ok: true, compatible: true }
    }
    return {
      ok: true,
      compatible:
        health.features?.safeSettingsEnv === true &&
        health.features?.attachmentStaging === true &&
        health.features?.teamPermissionBridge === true,
    }
  } catch {
    return { ok: false, compatible: false }
  }
}
