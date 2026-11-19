import type { Conversation, Scope, Workspace } from '@shared/types/db'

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

/**
 * 三段扁平数据 → 侧栏的树状结构。
 *
 * 派生规则：按归属分区 → 区内按工作区分组 → 默认分组（未分组）永远垫底。
 * 纯函数：同样的输入永远得到同样的输出，可以脱离 React 验证。
 */
export function buildSections(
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
