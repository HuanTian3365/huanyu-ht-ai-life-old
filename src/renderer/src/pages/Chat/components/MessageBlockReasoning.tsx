import { ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'

interface Props {
  text: string
}

/** 思考过程：默认折叠，点开看全文 */
export default function MessageBlockReasoning({ text }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ChevronRightIcon
          className={open ? 'size-3 rotate-90 transition-transform' : 'size-3 transition-transform'}
        />
        思考过程
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-1 whitespace-pre-wrap border-l-2 border-border pl-2 text-xs leading-relaxed text-muted-foreground">
          {text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
