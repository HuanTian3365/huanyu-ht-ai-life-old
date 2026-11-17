/**
 * window.api 的薄封装。
 * 组件与 hook 一律通过这里访问主进程，不直接碰 window.api。
 */

export const sessionApi = {
  listScopes: () => window.api.scope.list(),
  listWorkspaces: () => window.api.workspace.list(),
  createWorkspace: (path: string) => window.api.workspace.create(path),
  setWorkspaceExpand: (id: string, open: boolean) => window.api.workspace.expand(id, open),
  listConversations: () => window.api.conversation.list(),
  createConversation: (workspaceId: string | null) => window.api.conversation.create(workspaceId)
}

export const dialogApi = {
  pickDirectory: () => window.api.dialog.pickDirectory()
}

export const utilApi = {}
