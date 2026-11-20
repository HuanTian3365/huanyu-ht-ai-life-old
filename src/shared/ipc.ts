export const IPC = {
  /** 测试用 */
  ping: 'ping',
  /** Agent */
  agent: {
    // 发送
    send: 'agent:send',
    // 中断
    abort: 'agent:abort',
    // 事件
    event: 'agent:event',
    // 进行中的一轮快照
    snapshot: 'agent:snapshot'
  },
  /** 会话 */
  session: {
    /** 工作区 */
    workspace: {
      list: 'session:workspace:list'
    },
    /** 分组 */
    group: {
      list: 'session:group:list',
      create: 'session:group:create',
      expand: 'session:group:expand'
    },
    /** 对话 */
    conversation: {
      list: 'session:conversation:list',
      create: 'session:conversation:create',
      message: {
        /** 只读：消息由 LangGraph 的 checkpoint 持有，没有「追加」通道 */
        list: 'session:conversation:message:list'
      }
    }
  },
  /** 对话框 */
  dialog: {
    /** 选择目录 */
    pickDirectory: 'dialog:pickDirectory'
  }
} as const
