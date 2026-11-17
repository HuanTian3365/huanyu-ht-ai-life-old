import * as React from 'react'
import { ChevronRight, Folder, FolderOpen, Plus } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem
} from '@renderer/components/ui/sidebar'
import SidebarSessionItem from './SidebarSessionItem'
import { ConversationGroup } from '@renderer/hooks/useSessionList'

interface Props {
  group: ConversationGroup
  onAddConversation: (workspaceId: string | null) => Promise<void>
}

export default function SidebarSessionGroup({
  group,
  onAddConversation
}: Props): React.JSX.Element {
  const isUngrouped = group.workspaceId === null

  return (
    <SidebarMenuItem>
      <Collapsible className="group/collapsible" defaultOpen>
        <CollapsibleTrigger render={<SidebarMenuButton />}>
          <ChevronRight className="transition-transform group-data-open/collapsible:rotate-90" />
          {isUngrouped ? <Folder /> : <FolderOpen />}
          <span className="truncate">{group.title}</span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {group.conversations.length === 0 && (
              <SidebarMenuSubItem>
                <span className="block px-2 py-1 text-xs text-muted-foreground">暂无对话</span>
              </SidebarMenuSubItem>
            )}
            {group.conversations.map((conversation) => (
              <SidebarMenuSubItem key={conversation.id}>
                <SidebarSessionItem conversation={conversation} />
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
      {!isUngrouped && (
        <SidebarMenuAction
          title="在此工作区新建对话"
          onClick={() => void onAddConversation(group.workspaceId)}
        >
          <Plus />
        </SidebarMenuAction>
      )}
    </SidebarMenuItem>
  )
}
