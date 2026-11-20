import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Scope, Workspace } from '@shared/types/db'
import { agentApi, dialogApi, sessionApi } from '@renderer/lib/ipc'
import { useNavigate } from 'react-router'

export interface UseWorkspaceListResult {
  /** 侧栏要显示的树状结构：归属 → 分组 → 对话 */
  sections: ScopeSection[]
  /** 第一次加载时为 true */
  isLoading: boolean
  /** 错误信息 */
  error: string | null
  /** 新增工作区 */
  addWorkspace: () => Promise<void>
  /** 工作区展开|收起 */
  toggleWorkspaceOpen: (id: string, open: boolean) => Promise<void>
  /** 新建一个对话 */
  addConversation: (workspaceId: string | null) => Promise<void>
}

/** 一个工作区下的对话分组；默认分组（未分组）也占一个位置 */
export interface ConversationGroup {
  /** 分组唯一标识，直接用工作区记录 id；默认分组为 '<scopeId>:ungrouped' */
  key: string
  title: string
  /** 该分组对应的工作区 id；默认分组为 null（未分组对话的 workspace_id 就是 NULL） */
  workspaceId: string | null
  /** 是否为默认分组（未分组）：不可删、不可改名、永远排在同级别最后 */
  isDefault: boolean
  /** 展开状态 */
  isOpen: boolean
  /** 对话列表 */
  conversations: Conversation[]
}

/** 一个归属分区（侧栏的顶层分区） */
export interface ScopeSection {
  /** 归属信息 */
  scope: Scope
  /** 分组列表 */
  groups: ConversationGroup[]
}

/**
 * 侧栏的数据源：分区、工作区、对话。
 *
 * 只能在 Sidebar 里调用一次，再通过 props 往下传。
 * 多调用几次会各拿一份数据，改了一处别处不知道。
 *
 * 怎么把三段数据摆成树，写在 lib/sessionTree.ts 里，这里只负责拿数据和改数据。
 */
export function useSessionList(): UseWorkspaceListResult {
  const navigate = useNavigate()
  // 归属|工作区|对话
  const [scopes, setScopes] = useState<Scope[]>([])
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  // 加载状态|错误信息
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /** 拉取侧边栏数据 */
  const refresh = useCallback(async (): Promise<void> => {
    try {
      const [nextScopes, nextWorkspaces, nextConversations] = await Promise.all([
        sessionApi.listScopes(),
        sessionApi.listWorkspaces(),
        sessionApi.listConversations()
      ])
      setScopes(nextScopes)
      setWorkspaces(nextWorkspaces)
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

  /** 新增工作区 */
  const addWorkspace = useCallback(async (): Promise<void> => {
    const path = await dialogApi.pickDirectory()
    if (path === null) return // 用户取消
    await sessionApi.createWorkspace(path)
    await refresh()
  }, [refresh])

  /** 新建对话 */
  const addConversation = useCallback(
    async (workspaceId: string | null): Promise<void> => {
      const res = await sessionApi.createConversation(workspaceId)
      await refresh()
      navigate(`/chat/${res.id}`)
    },
    [navigate, refresh]
  )

  /** 工作区展开状态切换 */
  const toggleWorkspaceOpen = useCallback(async (id: string, open: boolean): Promise<void> => {
    const flip = (target: boolean): void => {
      setWorkspaces((prev) => prev.map((w) => (w.id === id ? { ...w, openStatus: target } : w)))
    }
    flip(open)
    try {
      await sessionApi.setWorkspaceExpand(id, open)
      setError(null)
    } catch (err) {
      flip(!open)
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [])

  /** 侧边栏树状数据 */
  const sections = useMemo<ScopeSection[]>(
    () => buildSections(scopes, workspaces, conversations),
    [scopes, workspaces, conversations]
  )

  return {
    sections,
    isLoading,
    error,
    addWorkspace,
    addConversation,
    toggleWorkspaceOpen
  }
}

/** 构建侧边栏树状数据 */
function buildSections(
  scopes: Scope[],
  workspaces: Workspace[],
  conversations: Conversation[]
): ScopeSection[] {
  return scopes.map((scope) => {
    // 普通工作区：顺序由 listWorkspaces 给出，这里不再排
    const groups: ConversationGroup[] = workspaces
      .filter((workspace) => workspace.scopeId === scope.id && !workspace.defaultFlag)
      .map((workspace) => ({
        key: workspace.id,
        title: workspace.title,
        workspaceId: workspace.id,
        isDefault: false,
        isOpen: workspace.openStatus,
        conversations: conversations.filter((c) => c.workspaceId === workspace.id)
      }))

    // 默认分组（未分组）最后 push，所以永远排在同级别末尾
    const virtual = workspaces.find(
      (workspace) => workspace.scopeId === scope.id && workspace.defaultFlag
    )
    if (virtual !== undefined) {
      groups.push({
        key: virtual.id,
        title: virtual.title,
        workspaceId: null, // 未分组对话的 workspace_id 是 NULL，不指向这条记录
        isDefault: true,
        isOpen: virtual.openStatus,
        conversations: conversations.filter((c) => c.workspaceId === null && c.scopeId === scope.id)
      })
    }
    return { scope, groups }
  })
}
