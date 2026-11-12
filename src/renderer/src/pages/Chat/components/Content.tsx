import { Bubble, BubbleContent } from '@renderer/components/ui/bubble'
import { Button } from '@renderer/components/ui/button'
import { Message, MessageContent, MessageFooter } from '@renderer/components/ui/message'
import {
  MessageScrollerProvider,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  MessageScroller
} from '@renderer/components/ui/message-scroller'
import { CopyIcon } from 'lucide-react'

export default function Content(): React.JSX.Element {
  const id = '1'
  const text =
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occ'
  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller>
        <MessageScrollerViewport>
          <MessageScrollerContent>
            <MessageScrollerItem messageId={id} scrollAnchor>
              <Message align="end">
                <MessageContent>
                  <Bubble align="start" variant="default">
                    <BubbleContent>{text}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>

              <Message align="start">
                <MessageContent>
                  <Bubble align="end" variant="muted">
                    <BubbleContent>How do I add a settings dialog?</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>

              <Message>
                <MessageContent className="gap-2">
                  <p>Install Di1223alog, then open it from the gear button.</p>
                  <MessageFooter>
                    <Button variant="ghost" size="icon-sm" aria-label="Copy">
                      <CopyIcon />
                    </Button>
                  </MessageFooter>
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
