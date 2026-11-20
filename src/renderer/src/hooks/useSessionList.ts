import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Group, Workspace } from '@shared/types/db'
import { agentApi, dialogApi, sessionApi } from '@renderer/lib/ipc'
import { useNavigate } from 'react-router'

export interface UseWorkspaceListResult {
  /** 侧栏要显示的树状结构：工作区 → 分组 → 对话 */
  sections: WorkspaceSection[]
  /** 第一次加载时为 true */
  isLoading: boolean
  /** 错误信息 */
  error: string | null
  /** 新增分组（挑一个目录登记） */
  addGroup: () => Promise<void>
  /** 分组展开|收起 */
  toggleGroupOpen: (id: string, open: boolean) => Promise<void>
  /** 新建一个对话 */
  addConversation: (groupId: string | null) => Promise<void>
}

/** 一个工作区下的分组节点；默认分组（未分组）也占一个位置 */
export interface GroupNode {
  /** 分组唯一标识，直接用分组记录 id；默认分组为 '<workspaceId>:ungrouped' */
  key: string
  title: string
  /** 该分组 id；默认分组传 null（未分组对话的 group_id 就是 NULL） */
  groupId: string | null
  /** 是否为默认分组（未分组）：不可删、不可改名、永远排在同工作区最后 */
  isDefault: boolean
  /** 展开状态 */
  isOpen: boolean
  /** 对话列表 */
  conversations: Conversation[]
}

/** 一个工作区块（侧栏的顶层区块） */
export interface WorkspaceSection {
  /** 工作区信息 */
  workspace: Workspace
  /** 分组节点列表 */
  groups: GroupNode[]
}

/**
 * 侧栏的数据源：工作区、分组、对话。
 *
 * 只能在 Sidebar 里调用一次，再通过 props 往下传。
 * 多调用几次会各拿一份数据，改了一处别处不知道。
 *
 * 怎么把三段数据摆成树，写在文件末尾的 buildWorkspaceSections 里，这里只负责拿数据和改数据。
 */
export function useSessionList(): UseWorkspaceListResult {
  const navigate = useNavigate()
  // 工作区|分组|对话
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  // 加载状态|错误信息
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /** 拉取侧边栏数据 */
  const refresh = useCallback(async (): Promise<void> => {
    try {
      const [nextWorkspaces, nextGroups, nextConversations] = await Promise.all([
        sessionApi.listWorkspaces(),
        sessionApi.listGroups(),
        sessionApi.listConversations()
      ])
      setWorkspaces(nextWorkspaces)
      setGroups(nextGroups)
      setConversations(nextConversations)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 第一次打开时拉取侧边栏数据
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  // 监听标题更新时间
  useEffect(() => {
    const off = agentApi.onEvent((event) => {
      if (event.type !== 'title') return
      setConversations((prev) =>
        prev.map((c) => (c.id === event.conversationId ? { ...c, title: event.title } : c))
      )
    })
    return off
  }, [])

  /** 新增分组 */
  const addGroup = useCallback(async (): Promise<void> => {
    const path = await dialogApi.pickDirectory()
    if (path === null) return // 用户取消
    await sessionApi.createGroup(path)
    await refresh()
  }, [refresh])

  /** 新建对话 */
  const addConversation = useCallback(
    async (groupId: string | null): Promise<void> => {
      const res = await sessionApi.createConversation(groupId)
      await refresh()
      navigate(`/chat/${res.id}`)
    },
    [navigate, refresh]
  )

  /** 分组展开状态切换 */
  const toggleGroupOpen = useCallback(async (id: string, open: boolean): Promise<void> => {
    const flip = (target: boolean): void => {
      setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, openStatus: target } : g)))
    }
    flip(open)
    try {
      await sessionApi.setGroupExpand(id, open)
      setError(null)
    } catch (err) {
      flip(!open)
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [])

  /** 侧边栏树状数据 */
  const sections = useMemo<WorkspaceSection[]>(
    () => buildWorkspaceSections(workspaces, groups, conversations),
    [workspaces, groups, conversations]
  )

  return {
    sections,
    isLoading,
    error,
    addGroup,
    addConversation,
    toggleGroupOpen
  }
}

/** 构建侧边栏树状数据：工作区 → 分组 → 对话 */
function buildWorkspaceSections(
  workspaces: Workspace[],
  groups: Group[],
  conversations: Conversation[]
): WorkspaceSection[] {
  return workspaces.map((workspace) => {
    // 普通分组：顺序由 listGroups 给出，这里不再排
    const nodes: GroupNode[] = groups
      .filter((group) => group.workspaceId === workspace.id && !group.defaultFlag)
      .map((group) => ({
        key: group.id,
        title: group.title,
        groupId: group.id,
        isDefault: false,
        isOpen: group.openStatus,
        conversations: conversations.filter((c) => c.groupId === group.id)
      }))

    // 默认分组（未分组）最后 push，所以永远排在同工作区末尾
    const virtual = groups.find((group) => group.workspaceId === workspace.id && group.defaultFlag)
    if (virtual !== undefined) {
      nodes.push({
        key: virtual.id,
        title: virtual.title,
        groupId: null, // 未分组对话的 group_id 是 NULL，不指向这条记录
        isDefault: true,
        isOpen: virtual.openStatus,
        conversations: conversations.filter(
          (c) => c.groupId === null && c.workspaceId === workspace.id
        )
      })
    }
    return { workspace, groups: nodes }
  })
}
