/** 归属类型ID */
export type ScopeId = 'admin' | (string & {})

/** 归属类型 */
export interface Scope {
  /** 级别标识,主键 */
  id: ScopeId
  /** 分区显示名，用户可改名；前端优先按 id 查 i18n 字典，查不到回落此值 */
  label: string
  /** 分区显示顺序，升序，0 起 */
  sortIndex: number
}

/** 工作区,对应磁盘上一个目录,只持有登记信息 */
export interface Workspace {
  id: string
  scopeId: ScopeId
  /** 显示名，默认取目录最后一段，可改 */
  title: string
  /** 目录绝对路径，已经过 fs.realpath 规范化 */
  path: string | null
  /** 是否为默认分组 */
  defaultFlag: boolean
  /** 打开状态 */
  openStatus: boolean
  /** 同级别内的分组显示顺序，升序，0 起 */
  sortIndex: number
  /** 创建时间，Unix 毫秒 */
  createdAt: number
  /** 最后修改时间，Unix 毫秒 */
  updatedAt: number
}

/** 对话（只含列表所需的元数据，正文不在此） */
export interface Conversation {
  id: string
  scopeId: ScopeId
  /** 所属工作区 id；null 表示未分组 */
  workspaceId: string | null
  /** 标题，默认「新对话」 */
  title: string
  /** 组内手动排序，升序=显示顺序；新对话为负数（插到最前） */
  sortIndex: number
  /** 创建时间，Unix 毫秒 */
  createdAt: number
  /** 最后修改时间，Unix 毫秒 */
  updatedAt: number
}
