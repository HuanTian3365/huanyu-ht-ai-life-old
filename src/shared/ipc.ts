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
    /** 分区 */
    scope: {
      list: 'session:scope:list'
    },
    /** 工作区 */
    workspace: {
      list: 'session:workspace:list',
      create: 'session:workspace:create',
      expand: 'session:workspace:expand'
    },
    /** 对话 */
    conversation: {
      list: 'session:conversation:list',
      create: 'session:conversation:create',
      message: {
        list: 'session:conversation:message:list',
        append: 'session:conversation:message:append'
      }
    }
  },
  /** 对话框 */
  dialog: {
    /** 选择目录 */
    pickDirectory: 'dialog:pickDirectory'
  }
} as const
