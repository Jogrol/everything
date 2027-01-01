import { useState, type ReactNode } from 'react'
import { versionLine } from '../lib/updates'
import { Pill, Quiet } from './Buttons'
import { Sheet } from './Sheet'
import { Txt } from './Text'
import { useTone } from './tone'

/** De regel onderaan een app en het paneel erbij: wat kan Claude hier. Apps met gegevens uit Thuis gebruiken `useClaudeSheet`. */
export function useClaudeNote(text: string, children?: ReactNode) {
  const { soft, faint } = useTone()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return {
    claudeButton: <Quiet label="Claude in deze app" ink={faint} onPress={() => setOpen(true)} style={{ alignSelf: 'center' }} />,
    claudeSheet: (
      <Sheet open={open} onClose={close} title="Claude in deze app" footer={<Pill label="Klaar" onPress={close} />}>
        <Txt color={soft} style={{ lineHeight: 24 }}>
          {text}
        </Txt>
        {children}
        <Txt size={14} color={faint}>
          {versionLine()}
        </Txt>
      </Sheet>
    ),
  }
}
