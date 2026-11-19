import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Scope, Workspace } from '@shared/types/db'
import { dialogApi, sessionApi } from '@renderer/lib/ipc'
import { useNavigate } from 'react-router'
import { agentApi } from '@renderer/lib/ipc'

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
  toggleWorkspaceOpen: (id: string, open: boolean) => Promise<void>
}

/**
 * 工作区与对话列表的唯一状态源。
 * 必须只调用一次（放在 Sidebar），通过 props 往下传，否则各处会各持一份状态。
 */
export function useSessionList(): UseWorkspaceListResult {
  const navigate = useNavigate()
  /** 归属列表 */
  const [scopes, setScopes] = useState<Scope[]>([])
  /** 工作区列表（含默认分组记录） */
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
  /**
   * 订阅标题更新：core 在首轮对话后会把新标题推过来。
   * 只更新这一条，不 refresh()——全量重拉三次 IPC 只为改一个字段，太重。
   */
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

  /**
   * 切换工作区展开状态。
   * 先翻本地 state 让界面立刻响应，再后台写库；写失败则翻回来并报错。
   * 不走 refresh：折叠是高频操作，没必要重拉整个列表。
   */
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

  /**
   * 树状结构
   * 派生：按归属分区 → 区内按工作区分组 → 默认分组（未分组）永远垫底
   */
  const sections = useMemo<ScopeSection[]>(() => {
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
          conversations: conversations.filter(
            (c) => c.workspaceId === null && c.scopeId === scope.id
          )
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
    addConversation,
    toggleWorkspaceOpen
  }
}
