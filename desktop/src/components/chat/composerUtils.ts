export const FALLBACK_SLASH_COMMANDS = [
  { name: 'help', description: 'Show available commands' },
  { name: 'status', description: 'Show current session status' },
  { name: 'compact', description: 'Compact local session history' },
  { name: 'clear', description: 'Start a fresh local session' },
  { name: 'cost', description: 'Show token usage and costs' },
  { name: 'session', description: 'List, switch, fork, or delete sessions' },
  { name: 'stats', description: 'Show workspace and session statistics' },
  { name: 'history', description: 'Show conversation history summary' },
  { name: 'tokens', description: 'Show token count for this conversation' },
  { name: 'cache', description: 'Show prompt cache statistics' },
  { name: 'mcp', description: 'Inspect configured MCP servers' },
  { name: 'init', description: 'Create a starter CLAUDE.md' },
  { name: 'diff', description: 'Show git diff for current workspace changes' },
  { name: 'bughunter', description: 'Inspect the codebase for likely bugs' },
  { name: 'commit', description: 'Generate a commit and create it' },
  { name: 'pr', description: 'Draft or create a pull request' },
  { name: 'issue', description: 'Draft or create a GitHub issue' },
  { name: 'ultraplan', description: 'Run a deep planning prompt' },
  { name: 'teleport', description: 'Jump to a file or symbol' },
  { name: 'export', description: 'Export the current conversation' },
  { name: 'plugin', description: 'Manage Claw Code plugins' },
  { name: 'agents', description: 'List configured agents' },
  { name: 'skills', description: 'List, install, or invoke skills' },
  { name: 'team', description: 'Manage agent teams' },
  { name: 'cron', description: 'Manage scheduled tasks' },
  { name: 'tasks', description: 'List, inspect, or stop running tasks' },
  { name: 'approve', description: 'Approve a pending tool execution' },
  { name: 'deny', description: 'Deny a pending tool execution' },
  { name: 'model', description: 'Show or switch the active model' },
  { name: 'permissions', description: 'Show or switch the permission mode' },
  { name: 'config', description: 'Inspect Claude config files' },
  { name: 'memory', description: 'Inspect loaded instruction memory files' },
  { name: 'providers', description: 'List available model providers' },
  { name: 'sandbox', description: 'Show sandbox isolation status' },
  { name: 'debug-tool-call', description: 'Replay the last tool call with debug details' },
  { name: 'doctor', description: 'Diagnose setup issues' },
]

export type SlashCommandOption = {
  name: string
  description: string
}

export function mergeSlashCommands(
  preferred: ReadonlyArray<SlashCommandOption>,
  fallback: ReadonlyArray<SlashCommandOption> = FALLBACK_SLASH_COMMANDS,
): SlashCommandOption[] {
  const merged = new Map<string, SlashCommandOption>()

  for (const command of preferred) {
    if (!command?.name) continue
    merged.set(command.name, {
      name: command.name,
      description: command.description?.trim() || '',
    })
  }

  for (const command of fallback) {
    if (!command?.name) continue
    const existing = merged.get(command.name)
    if (existing) {
      if (!existing.description && command.description) {
        merged.set(command.name, {
          ...existing,
          description: command.description,
        })
      }
      continue
    }
    merged.set(command.name, command)
  }

  return [...merged.values()]
}

export type SlashTrigger = {
  slashPos: number
  filter: string
}

export function findSlashTrigger(value: string, cursorPos: number): SlashTrigger | null {
  const textBeforeCursor = value.slice(0, cursorPos)
  let slashPos = -1

  for (let i = textBeforeCursor.length - 1; i >= 0; i--) {
    const ch = textBeforeCursor[i]!
    if (ch === '/') {
      if (i === 0 || /\s/.test(textBeforeCursor[i - 1]!)) {
        slashPos = i
        break
      }
      break
    }
    if (/\s/.test(ch)) {
      break
    }
  }

  if (slashPos < 0) return null

  const filter = textBeforeCursor.slice(slashPos + 1)
  if (/\s/.test(filter)) return null

  return { slashPos, filter }
}

export function replaceSlashToken(
  input: string,
  cursorPos: number,
  command: string,
  options?: { trailingSpace?: boolean },
): { value: string; cursorPos: number } {
  const trigger = findSlashTrigger(input, cursorPos)
  if (!trigger) {
    const prefix = input && !/\s$/.test(input) ? `${input} ` : input
    const token = `/${command}`
    const suffix = options?.trailingSpace !== false ? ' ' : ''
    const value = `${prefix}${token}${suffix}`
    return { value, cursorPos: value.length }
  }

  const before = input.slice(0, trigger.slashPos)
  const after = input.slice(cursorPos)
  const token = `/${command}`
  const suffix = options?.trailingSpace !== false ? ' ' : ''
  const value = `${before}${token}${suffix}${after}`
  const nextCursorPos = before.length + token.length + suffix.length
  return { value, cursorPos: nextCursorPos }
}

export type SlashToken = {
  start: number
  filter: string
}

export function findSlashToken(value: string, cursorPos: number): SlashToken | null {
  const trigger = findSlashTrigger(value, cursorPos)
  if (!trigger) return null
  return { start: trigger.slashPos, filter: trigger.filter }
}

export function replaceSlashCommand(
  value: string,
  cursorPos: number,
  command: string,
): { value: string; cursorPos: number } | null {
  const trigger = findSlashTrigger(value, cursorPos)
  if (!trigger) return null

  return replaceSlashToken(value, cursorPos, command, { trailingSpace: true })
}

export function insertSlashTrigger(
  value: string,
  cursorPos: number,
): { value: string; cursorPos: number } {
  const before = value.slice(0, cursorPos)
  const after = value.slice(cursorPos)
  const needsLeadingSpace = before.length > 0 && !/\s$/.test(before)
  const token = `${needsLeadingSpace ? ' ' : ''}/`
  return {
    value: `${before}${token}${after}`,
    cursorPos: before.length + token.length,
  }
}
