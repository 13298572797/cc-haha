import { useChatStore } from '../../stores/chatStore'
import { useTabStore } from '../../stores/tabStore'

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${s}s`
}

export function StreamingIndicator() {
  const activeTabId = useTabStore((s) => s.activeTabId)
  const sessionState = useChatStore((s) => activeTabId ? s.sessions[activeTabId] : undefined)
  const chatState = sessionState?.chatState ?? 'idle'
  const statusVerb = sessionState?.statusVerb ?? ''
  const elapsedSeconds = sessionState?.elapsedSeconds ?? 0
  const tokenUsage = sessionState?.tokenUsage ?? { input_tokens: 0, output_tokens: 0 }
  const verb = statusVerb || (chatState === 'thinking' ? 'Thinking' : chatState === 'tool_executing' ? 'Running' : 'Working')

  return (
    <div className="mb-5 mt-7 flex w-fit items-center gap-2 text-[13px] text-[#756C63]">
      <span className="material-symbols-outlined animate-pulse-dot text-[17px] text-[#D06743]">progress_activity</span>
      <span className="font-medium">{verb}...</span>
      {elapsedSeconds > 0 && (
        <span className="text-[12px] text-[#8C837A]">
          {formatElapsed(elapsedSeconds)}
        </span>
      )}
      {tokenUsage.output_tokens > 0 && (
        <span className="text-[12px] text-[#8C837A]">
          - {tokenUsage.output_tokens.toLocaleString()} tokens
        </span>
      )}
    </div>
  )
}
