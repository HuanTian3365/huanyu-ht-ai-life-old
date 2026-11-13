import * as React from 'react'

import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Message, MessageContent, MessageFooter } from '@renderer/components/ui/message'
import {
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerButton,
  MessageScroller,
  MessageScrollerItem
} from '@renderer/components/ui/message-scroller'
import { CopyIcon } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'

export default function Content(): React.JSX.Element {
  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller>
        <MessageScrollerViewport>
          <MessageScrollerContent>
            {new Array(15).fill(null).map((_, i) => (
              <MessageScrollerItem key={i}>
                <Message align="end">
                  <MessageContent className="gap-2">
                    <Bubble align="end" variant="muted">
                      <BubbleContent>
                        How do I add a settings dialog? It should open from the gear icon in the
                        header.
                      </BubbleContent>
                    </Bubble>
                  </MessageContent>
                </Message>
              </MessageScrollerItem>
            ))}
            <MessageScrollerItem>
              <Message align="end">
                <MessageContent>
                  <Bubble align="end" variant="muted">
                    <BubbleContent>How do I add a settings dialog?</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
              <Message>
                <MessageContent className="gap-2">
                  <p>Install Dialog, then open it from the gear button.</p>
                </MessageContent>
              </Message>
            </MessageScrollerItem>
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
