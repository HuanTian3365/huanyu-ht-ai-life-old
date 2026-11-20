import { ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'

interface Props {
  source: string
  message: string
  stack?: string
}

export default function MessageBlockError({ source, message, stack }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-sm text-red-600">
      <div>
        {source}: {message}
      </div>
      {stack !== undefined && stack !== '' && (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger className="mt-1 flex items-center gap-1 text-xs text-red-600/80 hover:text-red-600">
            <ChevronRightIcon
              className={
                open ? 'size-3 rotate-90 transition-transform' : 'size-3 transition-transform'
              }
            />
            堆栈
          </CollapsibleTrigger>
          <CollapsibleContent>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs text-foreground">
              {stack}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}
