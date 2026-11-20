import * as React from 'react'
import { Folder, FolderOpen, Plus } from 'lucide-react'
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
import type { GroupNode } from '@renderer/hooks/useSessionList'

/** 第二层分组的行：可折叠，展开后列出该分组下的对话（第三层） */
interface Props {
  /** 分组节点 */
  group: GroupNode
  /** 新建对话 */
  onAddConversation: (groupId: string | null) => Promise<void>
  /** 切换展开状态 */
  onToggleOpen: (id: string, open: boolean) => Promise<void>
}

export default function SidebarSessionGroup({
  group,
  onAddConversation,
  onToggleOpen
}: Props): React.JSX.Element {
  return (
    <SidebarMenuItem>
      {/* 受控：展开状态来自 group.isOpen，切换事件在 Root 的 onOpenChange 上 */}
      <Collapsible open={group.isOpen} onOpenChange={(open) => void onToggleOpen(group.key, open)}>
        <CollapsibleTrigger render={<SidebarMenuButton />}>
          {group.isOpen ? <FolderOpen /> : <Folder />}
          <span className="truncate">{group.title}</span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {group.conversations.length > 0 && (
            <SidebarMenuSub className="mr-0 pr-0">
              {group.conversations.map((conversation) => (
                <SidebarMenuSubItem className=" pr-0" key={conversation.id}>
                  <SidebarSessionItem conversation={conversation} />
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          )}
        </CollapsibleContent>
      </Collapsible>
      {/* action 必须留在 Collapsible 外面，否则点 + 会同时触发折叠 */}
      {!group.isDefault && (
        <SidebarMenuAction
          title="在此分组新建对话"
          onClick={() => void onAddConversation(group.groupId)}
        >
          <Plus />
        </SidebarMenuAction>
      )}
    </SidebarMenuItem>
  )
}
