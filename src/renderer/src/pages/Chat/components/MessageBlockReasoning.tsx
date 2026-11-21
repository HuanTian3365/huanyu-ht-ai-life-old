import { CircleCheckIcon } from 'lucide-react'

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleTrigger,
  TraceLine,
  TraceIcon,
  TraceTitle,
  TraceCollapsibleContent
} from '@renderer/components/ui/trace'

interface Props {
  text: string
}

/** 思考过程：默认折叠，点开看全文 */
export default function MessageBlockReasoning({ text }: Props): React.JSX.Element {
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger className="w-full">
          <TraceLine className="w-full">
            <TraceIcon>
              <CircleCheckIcon />
            </TraceIcon>
            <TraceTitle>思考:</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="whitespace-pre-wrap">{text}</TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}
