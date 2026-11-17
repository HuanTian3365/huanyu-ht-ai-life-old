import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Scope, Workspace } from '@shared/types/db'
import { dialogApi, sessionApi } from '@renderer/lib/ipc'

/** 一个工作区下的对话分组；workspaceId 为 null 表示「未分组」 */
export interface ConversationGroup {
  key: string
  title: string
  workspaceId: string | null
  conversations: Conversation[]
}

/** 一个归属分区（侧栏的顶层分区） */
export interface ScopeSection {
  scope: Scope
  groups: ConversationGroup[]
}

export interface UseWorkspaceListResult {
  sections: ScopeSection[]
  isLoading: boolean
  error: string | null
  addWorkspace: () => Promise<void>
  addConversation: (workspaceId: string | null) => Promise<void>
}

/**
 * 工作区与对话列表的唯一状态源。
 * 必须只调用一次（放在 Sidebar），通过 props 往下传，否则各处会各持一份状态。
 */
export function useSessionList(): UseWorkspaceListResult {
  /** 归属列表 */
  const [scopes, setScopes] = useState<Scope[]>([])
  /** 工作区列表 */
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  /** 对话列表 */
  const [conversations, setConversations] = useState<Conversation[]>([])

  /** 加载状态 */
  const [isLoading, setIsLoading] = useState(true)
  /** 错误信息 */
  const [error, setError] = useState<string | null>(null)

  /** 加载数据 */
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

  useEffect(() => {
    // 初次挂载时拉一次；refresh 内部第一个 await 之前没有 setState，规则误报
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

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
      await sessionApi.createConversation(workspaceId)
      await refresh()
    },
    [refresh]
  )

  /**
   * 树状结构
   * 派生：按归属分区 → 区内按工作区分组 → 未分组垫底
   */
  const sections = useMemo<ScopeSection[]>(() => {
    return scopes.map((scope) => {
      const groups: ConversationGroup[] = workspaces
        .filter((workspace) => workspace.scopeId === scope.id)
        .map((workspace) => ({
          key: workspace.id,
          title: workspace.title,
          workspaceId: workspace.id,
          conversations: conversations.filter((c) => c.workspaceId === workspace.id)
        }))

      const ungrouped = conversations.filter(
        (c) => c.workspaceId === null && c.scopeId === scope.id
      )
      if (ungrouped.length > 0) {
        groups.push({
          key: `${scope.id}:ungrouped`,
          title: '未分组',
          workspaceId: null,
          conversations: ungrouped
        })
      }

      return { scope, groups }
    })
  }, [scopes, workspaces, conversations])

  return {
    sections,
    isLoading,
    error,
    addWorkspace,
    addConversation
  }
}
