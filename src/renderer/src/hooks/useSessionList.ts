import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Scope, Workspace } from '@shared/types/db'
import { agentApi, dialogApi, sessionApi } from '@renderer/lib/ipc'
import { buildSections } from '@renderer/lib/session'
import type { ScopeSection } from '@renderer/lib/session'
import { useNavigate } from 'react-router'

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
 *
 * 树状派生在 lib/session.ts 的 buildSections 里，这里只管状态与副作用。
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

  /** 树状结构：三段扁平数据交给纯函数派生 */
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
