-- 元信息（schema 版本、以后的杂项开关）
CREATE TABLE IF NOT EXISTS hy_meta (
                                    key   TEXT PRIMARY KEY,   -- 元信息键名。
                                    value TEXT NOT NULL       -- 键对应的值，统一存字符串，读取方自行解析
);
-- 级别
CREATE TABLE IF NOT EXISTS hy_scope (
                                     id         TEXT    PRIMARY KEY,  -- 级别标识。内置 'system'/'admin'/'visitor'，允许自定义；用可读字符串便于代码直接引用
                                     label      TEXT    NOT NULL,     -- 分区显示名，用户可改名；前端优先按 id 查 i18n 字典，查不到回落此值
                                     sort_index INTEGER NOT NULL,     -- 分区显示顺序，升序从 0 起：system=0 / admin=1 / visitor=2
                                     created_at BIGINT  NOT NULL,     -- 创建时间，Unix 毫秒
                                     updated_at BIGINT  NOT NULL      -- 最后修改时间，Unix 毫秒
);

-- 工作区(文件夹分组)
CREATE TABLE IF NOT EXISTS hy_workspace (
                                         id         TEXT    PRIMARY KEY,                                   -- 工作区 id，UUID v4，应用层 crypto.randomUUID() 生成
                                         scope_id   TEXT    NOT NULL REFERENCES hy_scope(id) ON DELETE RESTRICT, -- 归属级别；级别下仍有工作区时禁止删除该级别
                                         title      TEXT    NOT NULL,                                      -- 显示名，默认取目录路径最后一段，可改
                                         path       TEXT    NOT NULL,                                      -- 目录绝对路径，写入前须经 fs.realpath 规范化（Windows 大小写不敏感）
                                         sort_index INTEGER NOT NULL,                                      -- 同级别内的分组显示顺序，升序从 0 起
                                         created_at BIGINT  NOT NULL,                                      -- 创建时间，Unix 毫秒
                                         updated_at BIGINT  NOT NULL                                       -- 最后修改时间，Unix 毫秒
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_workspace_path  ON hy_workspace(path);            -- 同一目录只能登记一次
CREATE INDEX        IF NOT EXISTS ix_workspace_scope ON hy_workspace(scope_id, sort_index); -- 按级别取工作区并按显示顺序排
-- 对话
CREATE TABLE IF NOT EXISTS hy_conversation (
                                            id           TEXT   PRIMARY KEY,                                 -- 对话 id，UUID v4，将来兼作消息表外键与日志目录名
                                            scope_id     TEXT   NOT NULL REFERENCES hy_scope(id) ON DELETE RESTRICT, -- 归属级别；冗余字段，正常继承自工作区，未分组对话靠它定级
                                            workspace_id TEXT,                                               -- 所属工作区；NULL=未分组；工作区删除时置 NULL，绝不连带删对话
                                            title        TEXT   NOT NULL,                                    -- 标题，默认「新对话」，将来由模型自动命名
                                            created_at   BIGINT NOT NULL,                                    -- 创建时间，Unix 毫秒
                                            updated_at   BIGINT NOT NULL,                                    -- 最后修改时间，Unix 毫秒；列表「最近更新」排序依据
                                            FOREIGN KEY (workspace_id) REFERENCES hy_workspace(id) ON DELETE SET NULL  -- 删工作区→对话回未分组
);
CREATE INDEX IF NOT EXISTS ix_conversation_scope     ON hy_conversation(scope_id, updated_at DESC);     -- 按级别取对话
CREATE INDEX IF NOT EXISTS ix_conversation_workspace ON hy_conversation(workspace_id, updated_at DESC); -- 组内列表主查询
