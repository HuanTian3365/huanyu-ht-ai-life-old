import * as React from 'react'
import { ChevronRight, File, Folder } from 'lucide-react'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub
} from '@renderer/components/ui/sidebar'

type TreeItem = string | TreeItem[]

// 示例数据。接入真实的会话 / 文件树之后替换。
const data = {
  tree: [
    ['app', ['api', ['hello', ['route.ts']], 'page.tsx', 'layout.tsx', ['blog', ['page.tsx']]]],
    ['components', ['ui', 'button.tsx', 'card.tsx'], 'header.tsx', 'footer.tsx'],
    ['lib', ['util.ts']],
    ['public', 'favicon.ico', 'vercel.svg'],
    '.eslintrc.json',
    '.gitignore',
    'next.config.js',
    'tailwind.config.js',
    'package.json',
    'README.md'
  ]
}

export default function LayoutSidebarSession(): React.JSX.Element {
  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>会话列表</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {data.tree.map((item, index) => (
              <Tree key={index} item={item} />
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  )
}

function Tree({ item }: { item: TreeItem }): React.JSX.Element {
  const [name, ...items] = Array.isArray(item) ? item : [item]

  if (!items.length) {
    return (
      <SidebarMenuButton isActive={name === 'button.tsx'} className="data-active:bg-transparent">
        <File />
        {name}
      </SidebarMenuButton>
    )
  }

  return (
    <SidebarMenuItem>
      <Collapsible
        className="group/collapsible"
        defaultOpen={name === 'components' || name === 'ui'}
      >
        <CollapsibleTrigger render={<SidebarMenuButton />}>
          <ChevronRight className="transition-transform group-data-open/collapsible:rotate-90" />
          <Folder />
          {name}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {items.map((subItem, index) => (
              <Tree key={index} item={subItem} />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}
