import type { UIAttachment } from '../../types/chat'
import { AttachmentGallery } from './AttachmentGallery'
import { MessageActionBar } from './MessageActionBar'

type Props = {
  content: string
  attachments?: UIAttachment[]
}

export function UserMessage({ content, attachments }: Props) {
  const hasText = content.trim().length > 0

  return (
    <div className="group mb-5 flex items-start gap-2">
      <div className="min-w-0 max-w-[76%] space-y-2">
        {attachments && attachments.length > 0 && (
          <AttachmentGallery attachments={attachments} variant="message" />
        )}

        {hasText && (
          <div
            className="whitespace-pre-wrap break-words rounded-[7px] bg-[#EEF6FF] px-3 py-2 text-[14px] leading-6 text-[#0B63B6]"
          >
            {content}
          </div>
        )}
      </div>

      {hasText && (
        <MessageActionBar
          copyText={content}
          copyLabel="Copy prompt"
        />
      )}
    </div>
  )
}
