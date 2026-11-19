import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Conversation, Scope, Workspace } from '@shared/types/db'
import { agentApi, dialogApi, sessionApi } from '@renderer/lib/ipc'
import { buildSections } from '@renderer/lib/sessionTree'
import type { ScopeSection } from '@renderer/lib/sessionTree'
import { useNavigate } from 'react-router'

export interface UseWorkspaceListResult {
  /** 侧栏要显示的树：分区 → 分组 → 对话 */
  sections: ScopeSection[]
  /** 第一次加载时为 true */
  isLoading: boolean
  /** 出错信息，没出错就是 null */
  error: string | null
  /** 选一个目录，加为新工作区 */
  addWorkspace: () => Promise<void>
  /** 新建一个对话并跳过去；传 null 表示放进「未分组」 */
  addConversation: (workspaceId: string | null) => Promise<void>
  /** 展开 / 收起一个工作区 */
  toggleWorkspaceOpen: (id: string, open: boolean) => Promise<void>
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

  /** 重新从数据库拉一遍全部数据 */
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
    // 第一次打开时拉一次。eslint 以为这里会同步改状态，实际不会
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  /**
   * 标题更新：core 在第一轮聊完后会把新标题推过来。
   * 只改这一条的标题，不整个重新加载——为了一个字段重拉三次，不划算。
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
   * 展开 / 收起一个工作区。
   * 先改界面让它立刻有反应，再后台存库；存失败就翻回来并报错。
   * 不整个重新加载——折叠是常做的事，每次都重拉列表太浪费。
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

  /** 把三段数据摆成侧栏要的树 */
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
