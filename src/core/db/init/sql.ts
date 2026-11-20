/**
 * 当前DDL版本
 * 修改SQL语句时，请务必更新此版本号
 */
export const SCHEMA_VERSION = 6
/** 建表语句 */
export const DDL = `
-- 元信息（schema 版本、以后的杂项开关）
CREATE TABLE IF NOT EXISTS hy_meta
(
    key   TEXT PRIMARY KEY, -- 元信息键名。
    value TEXT NOT NULL     -- 键对应的值，统一存字符串，读取方自行解析
);

-- 级别
CREATE TABLE IF NOT EXISTS hy_scope
(
    id         TEXT PRIMARY KEY, -- 级别标识。内置 'system'/'admin'/'visitor'，允许自定义；用可读字符串便于代码直接引用
    label      TEXT    NOT NULL, -- 分区显示名，用户可改名；前端优先按 id 查 i18n 字典，查不到回落此值
    sort_index INTEGER NOT NULL, -- 分区显示顺序，升序从 0 起：system=0 / admin=1 / visitor=2
    created_at BIGINT  NOT NULL, -- 创建时间，Unix 毫秒
    updated_at BIGINT  NOT NULL  -- 最后修改时间，Unix 毫秒
);

-- 工作区(文件夹分组)
CREATE TABLE IF NOT EXISTS hy_workspace
(
    id           TEXT PRIMARY KEY,                                             -- 普通工作区 UUID v4；默认分组固定为 '<scopeId>:ungrouped'
    scope_id     TEXT    NOT NULL REFERENCES hy_scope (id) ON DELETE RESTRICT, -- 归属级别
    title        TEXT    NOT NULL,                                             -- 显示名；默认分组由 seed 显式写「未分组」
    path         TEXT,                                                         -- 目录绝对路径；NULL 表示虚拟分组
    default_flag INTEGER NOT NULL DEFAULT 0,                                   -- 1=默认分组(未分组)，0=普通工作区
    open_status  INTEGER NOT NULL DEFAULT 1,                                   -- 展开状态：0 收起 / 1 展开
    sort_index   INTEGER NOT NULL,                                             -- 同级别内显示顺序，升序
    created_at   BIGINT  NOT NULL,                                             -- 创建时间，Unix 毫秒
    updated_at   BIGINT  NOT NULL,                                             -- 最后修改时间，Unix 毫秒
    CHECK ((default_flag = 1 AND path IS NULL) OR (default_flag = 0 AND path IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_workspace_path ON hy_workspace (path); -- 同一目录只登记一次；NULL 不参与，虚拟分组可多条
CREATE UNIQUE INDEX IF NOT EXISTS ux_workspace_default ON hy_workspace (scope_id) WHERE default_flag = 1; -- 每个级别最多一条默认分组
CREATE INDEX IF NOT EXISTS ix_workspace_scope ON hy_workspace (scope_id, sort_index);

-- 对话
CREATE TABLE IF NOT EXISTS hy_conversation
(
    id             TEXT PRIMARY KEY,                                             -- 对话 id，UUID v4
    scope_id       TEXT    NOT NULL REFERENCES hy_scope (id) ON DELETE RESTRICT, -- 归属级别；冗余字段，未分组对话靠它定级
    workspace_id   TEXT,                                                         -- 所属工作区；NULL=未分组
    title          TEXT    NOT NULL,                                             -- 标题，默认「新对话」
    sort_index     INTEGER NOT NULL,                                             -- 组内手动排序，升序=显示顺序；新对话取 MIN-1 插到最前，允许负数
    created_at     BIGINT  NOT NULL,                                             -- 创建时间，Unix 毫秒
    updated_at     BIGINT  NOT NULL,                                             -- 最后修改时间，Unix 毫秒；「最近更新」视图排序依据
    summary        TEXT,                                                         -- 早期对话压缩成的「记忆」纯文本；V0.4 才写
    summary_cursor INTEGER,                                                      -- 已压到哪条 message.seq；V0.4 才写
    summary_tokens INTEGER,                                                      -- 摘要自身的 token 估算；V0.4 才写
    current_plan   TEXT,                                                         -- 可选：当前计划投影 JSON；丢了能从消息重建
    FOREIGN KEY (workspace_id) REFERENCES hy_workspace (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_conversation_manual ON hy_conversation (workspace_id, sort_index); -- 手动排序视图
CREATE INDEX IF NOT EXISTS ix_conversation_recent ON hy_conversation (workspace_id, updated_at DESC); -- 最近更新视图
CREATE INDEX IF NOT EXISTS ix_conversation_scope ON hy_conversation (scope_id, updated_at DESC); -- 按级别取对话
CREATE INDEX IF NOT EXISTS ix_conversation_workspace ON hy_conversation (workspace_id, updated_at DESC); -- 组内列表主查询

-- 对话内容
CREATE TABLE IF NOT EXISTS hy_message
(
    id              TEXT PRIMARY KEY,                                                   -- UUID v4；允许调用方预生成
    conversation_id TEXT    NOT NULL REFERENCES hy_conversation (id) ON DELETE CASCADE, -- 所属对话
    seq             INTEGER NOT NULL,                                                   -- 会话内单调递增，从 1 起
    role            TEXT    NOT NULL,                                                   -- user / assistant / tool / system
    content         TEXT    NOT NULL,                                                   -- JSON: ContentBlock[]
    status          TEXT    NOT NULL DEFAULT 'done',                                    -- done / aborted / error
    tool_call_id    TEXT,                                                               -- 仅 role='tool'：对应 tool-call block 的 id
    metadata        TEXT,                                                               -- JSON: MessageMetadata；无则 NULL
    created_at      BIGINT  NOT NULL,                                                   -- 创建时间，Unix 毫秒
    UNIQUE (conversation_id, seq)                                                       -- 同时充当 listMessages 的索引
);

`
