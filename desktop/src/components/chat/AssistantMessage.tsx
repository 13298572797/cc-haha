import { MarkdownRenderer } from '../markdown/MarkdownRenderer'
import { MessageActionBar } from './MessageActionBar'
import { InlineImageGallery } from './InlineImageGallery'
import { AssistantFileArtifacts } from './AssistantFileArtifacts'

type Props = {
  content: string
  isStreaming?: boolean
  workDir?: string | null
}

export function AssistantMessage({ content, isStreaming, workDir }: Props) {
  return (
    <div className="group mb-5 flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] leading-7 text-[#24201B]">
          <MarkdownRenderer content={content} />
          {!isStreaming && <InlineImageGallery text={content} />}
          {!isStreaming && <AssistantFileArtifacts content={content} workDir={workDir} />}
          {isStreaming && (
            <span className="ml-0.5 inline-block h-4 w-0.5 animate-shimmer bg-[var(--color-brand)] align-text-bottom" />
          )}
        </div>
      </div>

      <MessageActionBar
        copyText={isStreaming ? undefined : content}
        copyLabel="Copy reply"
      />
    </div>
  )
}
