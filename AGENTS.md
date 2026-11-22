# AGENTS.md

本文件是本仓库的 Agent 入口。开工前先读这里，再决定要不要读别的东西。

---

## 0. 铁律：未经同意，不动代码

**本项目的代码，除非用户明确同意，否则绝不能改。**

- 任何会**改动**东西的操作，都要用户先同意：改文件、重构、装或升级依赖、改配置、提交、切分支、跑会写入产物的命令（下面第 3 条列出的日常自检除外）。
- **不改代码的事可以直接做**：读文件、搜索、查 git 状态与历史、看日志和输出。结论与方案照常给。
- 日常自检可以直接跑：`pnpm typecheck`、`pnpm lint`、`pnpm dev`、看 `out/` 里的输出。会改源码或产物的先问：`pnpm format`（直接改源码）、`pnpm build`（写 `out/`）。
- 同意之后，改动范围仅限授权内容。不确定要不要动手时先问，不要先改，也不做顺带的「顺手优化」、格式化、重命名。

---

## 1. 项目目标

**做一个独立桌面软件：启动后就是「她」。**

她的名字叫幻雨。

不是「带插件的聊天客户端」，而是一个**长期运行的角色**——人格、记忆、声音、能力、身体属于同一个连续存在的个体。关掉再打开，还是同一个人。

她有自己的记忆，记得住以前的事；有自己的脾气，不会因为换个说法就变成另一个人；能对话，也能在自己的世界里待着。不套 DSH 那套皮肤与插件组合，也不靠 prompt 临时演。

> 这里故意写得很粗。做什么的细节、先后顺序、技术选型、做到什么程度，目前都不确定——**别把这段当需求清单或验收标准去补齐**，也别让上面几句话限制住思路。等定下来了，再沉淀进 `docs/规范与定义/`。

---

## 2. 阶段与当前阶段

**当前：优化阶段。** 项目分两个阶段，各管各的，别混着来。

### 2.1 开发阶段（已过）

这一阶段只追求「功能跑通」，不追求「写得好」。

- 以最快速度把功能做出来、能跑起来为准。
- 优化、抽象、性能、边界处理、补测试、重构这类**不影响当前功能**的事，全部推到后期的优化阶段再做。当时顺手做，既拖慢进度，又容易和主线打架。
- 撞见明显的可优化点，**不要当场改**：在对应文件的相应位置留一行注释，写清要做什么、为什么——

  ```ts
  // TODO(优化): 这里每次请求都重新创建 client，后期改成复用单例
  ```

- 例外只有一种：**会让人根本跑不起来的问题**（类型错误、启动失败、数据损坏、构建断裂），当场就修。
- 留 TODO 同样是改代码，仍然要先获得同意（见 §0）。

### 2.2 优化阶段（当前）

这一阶段负责**代码质量**：修 bug、把功能做细、把代码收拾干净。

- **干什么**：修 bug、把功能的详细实现补齐（原来「能跑就行」的部分做扎实）、在已有功能上补增删改这类完善（例：侧边栏现在只有列表，就该能重命名、能删除、能搜索）、美化代码结构、补注释、整理文件与命名、抽公共逻辑、清掉遗留的 TODO。
- **动手前先问三件事**：
  1. **会不会影响别的功能？** 回归面多大，波及到的地方要不要一起看。
  2. **是不是最简做法？** 有没有改动更少、代码更短的路径；别为了好看引入新抽象。
  3. **该不该留痕？** 该记的进 `docs/待实现/`；改动大的按开发计划开新版本。
- **怎么干**：一次只推进一件事；改完跑 `pnpm typecheck` / `pnpm lint`，能自测的先自测；做完把对应待实现条目的状态推进到位。
- **功能的边界**：能加功能，但只在**已有功能上长**——侧边栏列表加重命名、删除、搜索，正是这一阶段该干的。整块从零的新模块（新页面、新能力体系）不在此列，仍按开发阶段那套走：先跑通，再回头优化。

---

## 3. 进程结构与职责（快速定位）

以下是脚手架现状，不代表最终架构。

依赖方向：`renderer → (IPC) → main → core`，`shared` 被各层共同引用。

分工原则：

- **core 是 AI 核心**，不依赖 Electron，能脱离应用单独跑、单独测。
- **main 是接线的地方**：把 core 接进来，AI 功能也在这里往外扩展，再通过 IPC 交给前端调用。它自己只做窗口与生命周期、IPC 注册、参数校验后转发；凡是「先做什么、再做什么」的顺序逻辑，一律下沉 core。

| 目录 | 运行位置 | 职责 |
| --- | --- | --- |
| `src/core/` | 纯 TypeScript，不依赖 Electron | **AI 核心**：对话图（`graph/`：`state` 图状态、`chat` 图定义与取历史、`saver` 自实现的 LangGraph checkpointer）、一轮对话编排（`agent/loop.ts`）、模型初始化（`llm/model.ts`）、投影与流解析（`utils/`：`mappingMessage` / `parseStream` / `getHistoryMessage` / `title` / `log`）、自检脚本（`test/test.ts`）。对外出口是 `src/core/export.ts`，不是 `index.ts` |
| `src/main/` | Electron 主进程 | **接线层**：把 core 接进来、在这里扩展 AI 功能，通过 IPC 暴露给渲染层；自己只做窗口与生命周期、IPC 注册、参数校验后转发 |
| `src/main/database/` | Electron 主进程 | **数据库层**：开库关库与连接管理（`index.ts`）、DDL 与种子数据（`init/sql.ts` / `init/data.ts` / `init/migrate.ts`）、仓储实现（`service/types.ts` 的 `DatabaseRepository` 契约 + `service/impl/sqlite/` 的 better-sqlite3 实现与行转换）。**业务表和 LangGraph 的 checkpoint 表共用一个 `data/workSpace.db`、同一个连接** |
| `src/preload/` | 预加载脚本（桥） | 用 `contextBridge` 把受控 API 暴露为 `window.api`，页面靠它访问主进程。目标是只暴露真正需要的方法；**现状** `window.electron` 还带着 `@electron-toolkit/preload` 的原始 `ipcRenderer`（可绕过 `window.api` 直连任意 channel），属待收紧项 |
| `src/renderer/` | 渲染进程（React + Vite） | 界面：页面、布局、路由、UI 组件。目录与命名**必须**遵守 `docs/规范与定义/01.渲染层架构与命名规范.md` |
| `src/shared/` | 跨层共享 | 各层共用的类型与常量：`ipc.ts` 通道名、`types/{agents,messages,conversationList}.ts` |

> **已知越界（2026-11-21 核对，未修）**：`src/core/utils/title.ts` 直接 `import { getRepository } from '@main/database'`，即 core 反向依赖 main 的存储层，与上表的单向方向相反——`main/database` 本身不依赖 Electron（只是原生模块），所以能跑，但 core 已不能完全脱离主进程；同批还有 `core/graph/saver.ts` 与 `core/index.ts` 以 type-only 方式引用 `better-sqlite3`。要收回来就得给 core 一条自己的仓储接口。

---

## 4. 文档索引（`docs/`）

`docs` 分六类，按优先级从上到下递减，**可见性也各不相同**：

### 4.1 `docs/规范与定义/` —— 优先看

**这是目前已知确定的内容。写代码、定结构之前，先看这里。** 与代码实现冲突时以文档为准——但仅指**命名与结构约定**，不包含代码现状描述（现状以代码为准，见 §3、§6）。

| 文件 | 大体描述 |
| --- | --- |
| `01.渲染层架构与命名规范.md` | 渲染层（`src/renderer/**`）的唯一权威规范，v1.2。含：一句话总则、目录骨架、目录命名、文件命名、标识符命名、`index` 与 barrel 规则、路由与布局、拆分阈值与升级信号、禁止清单、工具与操作约定，附规范来源，以及附录 B「落地现状」（2026-11-21 按当前代码重写：哪些与示意图不同但合规、哪些待修）。 |
| `02.对话列表三层架构.md` | 对话列表领域模型的唯一权威定义，v1.1。含：一句话总则（工作区 → 分组 → 对话）、三层定义与不变式（`hy_workspace` / `hy_group` / `hy_conversation`）、从属关系与冗余规则、排序、界面映射、命名规则与代码落点（IPC 通道 `workspace:*` / `group:*` / `conversation:*`，落点在 `src/main/database/` 与 `src/shared/types/conversationList.ts`）、禁止清单。**只讲架构，不含能力扩展与历史沿革。** 对话正文不在三层里：消息由 LangGraph 的 checkpoint 表持有（`hy_checkpoints` / `hy_writes`），没有 `hy_message` 表 |

### 4.2 `docs/开发计划/` —— 实现目标

讨论定稿、要落地实现时转到这里。每个计划一个子目录，命名 `序号.开发状态-目标`（例：`02.未实现-语音接入`），目录内含 `README.md` 与 `V1/`、`V2/`……

- **开发状态**四选一，直接写进目录名：`未实现` / `开发中` / `已完成` / `废弃`。状态推进就重命名目录并同步索引；标 `废弃` 的留着不删。
- **README.md 写三件事**：**版本清单**（每版一行：版本号、创建时间、这一版是什么、相对上一版改了什么）、**基准目标**（定稿版本，实现方向以它为准）、**当前版本**（当前该用哪一版文档）。
- 版本目录只增不改：改文档就开新版本目录，旧版本原样留着。
- 动代码之前，先看 README 里的基准目标与当前版本。

| 目录 | 目标 | 当前版本 |
| --- | --- | --- |
| `01.已完成-对话链路/` | 对话链路：发一句话她回一句、关掉再开还在；再做到流式 / 中断 / markdown / 标题，然后是工具，最后是长对话压缩。V1–V4 是**旧体系**的档案（消息表 `hy_message` + 自增 `seq`、`AgentEvent` 5→7 种、工具链路、`toLangchain` 双向转换、`core/db`），已随 2026-11-21 的 LangGraph 迁移整体作废，只作历史记录保留。**V5（2026-11-21）是当前体系的唯一描述**（只一份 `对话链路设计.md`）：LangGraph `StateGraph` + 自实现 checkpointer、消息只存 checkpoint、投影单向（`mappingMessage`）、`AgentEvent` 5 种 + `agent:snapshot`。README 里已写明：V2 的「消息表 + seq」与「按 messageId 精确追加」两条已被推翻，**建议把基准目标从 V2 改成 V5，等用户拍板**（拍板前基准仍标 V2） | V5 |

### 4.3 `docs/待实现/` —— TODO 与 BUG

开发中发现的待办和缺陷记在这里，一个文件一条，命名 `序号.(TODO|BUG)-状态-问题`，序号从 `01` 起（例：`01.TODO-发起-用量统计恒空.md`）。

- **状态三选一**：`发起` / `实现` / `完成`。状态一变就重命名文件，并同步 `00.总览.md` 与本索引。
- **正文五部分**：① 问题内容——什么问题、怎么发现的 ② 原因——为什么会这样 ③ 整改措施——怎么修 ④ 发起时间——精确到秒 ⑤ 预计实施阶段——`后期` / `XX 功能实现后` / 具体时间，允许模糊。
- **`00.总览.md` 常驻**：一行一条，写问题概述（不必长）、发起时间、状态；增删条目或改状态都要同步维护。
- 记在这里不等于可以动手，改代码仍按 §0。

| 文件 | 状态 | 问题概述 |
| --- | --- | --- |
| `00.总览.md` | — | 全部 TODO / BUG 的概述、发起时间、状态 |
| `01.TODO-发起-中断后模型不知道上轮被打断.md` | 发起 | `aborted` 的半截文本送进上下文时没带中断标记，模型可能当成完整表述；现体系里模型直接读 checkpoint 中的 `AIMessage`，落点改为 `core/agent/loop.ts` 的 `emitAborted()`（构造 `AIMessage` 时给正文加尾注），计划后期做 |
| `02.BUG-完成-流式期间切回对话看不到正在生成的内容.md` | 完成 | **已修**：main 新增 `live` 台账（与 `running` 分工）+ `agent:snapshot` 快照通道，`useChat` 切回时并行拉快照造占位、按快照置 `isSending`、`assistant-end` 关状态；另修 `send` 失败静默与输入被清空。2026-11-20 用户实测通过（事件流 / 崩溃恢复未做） |
| `03.TODO-发起-消息排队.md` | 发起 | 生成中再次发送走 `onQueue` 空实现、输入被吞；排队是既定方向但未实现。后期需定：队列放渲染层还是 main Inbox、`agent:send` 生成中改入队而非抛错、三态 UI、队列是否进快照、跨轮行为 |
| `04.TODO-发起-对话期间报错处理.md` | 发起 | 报错提示未分级：并发拒绝被当错误弹红字、模型失败时气泡 error block 与顶部红字双重提示。后期按来源分流（与 `03` 同批设计，排队上线后「被拒绝」这类错误应消失） |
| `05.BUG-完成-反复读文件时模型只思考不回复.md` | 完成 | **已修**：`blank` 兜底（不再落空气泡，改 error 说明）+ 思考收集（`extractReasoningDelta` → `reasoning` block，前端折叠展示）+ `log/log.txt` 记录原始输出便于排查。剩余「模型只思考不回复」属 provider 行为，非本侧可修 |
| `06.TODO-发起-事件体系接入前的四条约束.md` | 发起 | 新事件体系（轮级 + 块级事件）接入前必须处理的四条：①工具步骤的 `usage` 无处落（`reasoning-end` 要带 usage）②中断/报错时工具块收不了尾、且 `tool_calls` 无响应会 400（要补 `ToolMessage(status:'error')`）③`MAssistant` 无 status、缺「还在流」信号（reducer 内部 `streaming` 标记）④`turn-end` 缺兜底收尾（残留 `running` 块置终态）。详见文件 |

### 4.4 `docs/调研/` —— 一般不用看

预研资料，记录外部案例与生态判断。**除非用户明确要求，一般不需要读**，也不要据此自行改动设计。

| 文件 | 大体描述 |
| --- | --- |
| `01.大肥鱼调研.md` | 「大肥鱼」现象调研：名字与形象来历、可考时间线、一条鱼如何被技术拼出来、生态规模与商业面、争议与风险、自建的现实路线、作者判断。 |
| `02.Neuro-sama调研.md` | Neuro-sama 案例调研：她是谁、时间线（比强模型更早）、技术拆解、为何让人上头（比技术更重要的部分）、商业与行业位置、与大肥鱼的结构性对比、争议与隐忧。 |
| `03.DSH对话列表结构调研.md` | DSH 对话列表结构调研：Workspace 分组与会话的两层模型、workspace 域 v2 持久 schema、会话 header 与列表摘要、「未分组」的差集派生、排序/置顶/归档/水位线、行与组头 UI 组成，附与 system/admin/visitor 设计的对照观察。 |
| `04.DSH与Codex会话存储调研.md` | DSH 与 Codex 会话存储调研：两者均为 append-only 事件流、content blocks 正文、工具调用与结果分离、流式期间不写库、压缩与分叉作为事件；附 DSH 实测数据（zstd 多帧格式、23 种事件全表、stream/replayState、投影缓存两层架构）、Codex rollout 格式，以及与「消息表 + UPDATE」设想的对照观察。 |
| `05.会话消息类型调研.md` | DSH 与 Codex 会话消息类型调研：Codex 的 17 个 `ResponseItem` 变体与 `#[serde(other)]` 兜底、`ContentItem` 三型、`MessagePhase` 过程/结论、旁路 `passthrough.turn_id`；DSH 的 62 种事件类型全表、`ignorable` 白名单兼容机制、`surfaceOp: append/replace`、单调整数版本策略；附两者对照，以及「初版 6 种 + 留位 6 种 + 三个扩展位机制」的观察。 |
| `06.DSH流式期间切换会话的实现.md` | DSH 流式期间切换会话的实现调研（2026-11-20，对应 `02.BUG`）：流式期间同样不写日志，但 Host 进程内为每个会话保留活跃 attempt 缓冲（`startedAfterSeq`/`nextIndex`/紧凑 stream），follow 的 opening 帧把这份缓冲作为 reconnect baseline 交给晚加入的订阅者，客户端重建成 `assistant/live-chunk` 临时行、用分数 seq 插进持久序列缝隙，attempt 结算时由 `settle-assistant` 原子替换；序号不连续走 rebaseline 而非静默忽略。附与幻雨的逐项对照，以及「真实分水岭是进行中状态归谁持有，不是要不要事件流」的结论。 |

### 4.5 `docs/讨论/` —— 讨论现场，可索引

和用户聊出来的东西暂存在这里，命名 `01.YYYY-MM-DD-主题.md`（序号递增）。

- 只有**讨论**才往这里写（"检查代码""改个文件"这类指示不写）。
- 建文档要用户同意（见 §5.6）。
- 用户拍板前，一切都留在这里等整理；拍板后再决定归档到 `规范与定义` / `调研` / `暂存`。
- 同一讨论被拆成两个对话、或发现文档被别人改过（内容与当前讨论对不上）时，按 §5.7 处理。

| 文件 | 大体描述 |
| --- | --- |
| `02.2026-11-20-代码去除取舍记录.md` | **（台账，不是讨论）** 删除代码时的取舍记录，每条固定六项：标题+路径 / 原作用 / 去除原因 / 源代码 / 相关文档 / 相关引用；只追加不覆盖。已记两条：删掉 `core/db/recover.ts` 的启动全库扫描恢复；删掉 `sql/` 目录（过期 DDL 副本）。以后每次删代码都往这里追加。 |
| `03.2026-11-21-langchain迁移后core阅读指南.md` | **（代码导读，不是讨论）** 迁移后 `src/core` 的逐文件解读：一次对话的完整时序、旧/新概念对照表、各文件为什么这么写、数据库全景、深水区问答（为什么用 checkpoint 不用消息表、为什么投影单向、为什么 `streamMode` 只开 `messages`、为什么中断时 `updateState` 不能带 signal、为什么放弃 `node:sqlite` 并自己实现 saver……）。**⚠️ 已被 2026-11-21 19:18 的 `dcb5952`「精简代码」大面积推翻**（`core/db` → `main/database`、`core/tools` 删除、`projection.ts` → `utils/mappingMessage.ts`、`fromLangchain.ts` → `utils/parseStream.ts`、`hy_message` 表已不存在）；只当迁移当时的记录看，文件清单见文档头的对照表，现状以 `AGENTS.md` §3 与代码为准 |
| `04.2026-11-21-渲染层架构与命名规范-重构前.md` | **（备份，不是讨论）** `docs/规范与定义/01.渲染层架构与命名规范.md` 在 2026-11-21 按当前代码重写附录 B、补 §9.1 现状之前的原件。**它不是规范**，冲突时一律以 `规范与定义/` 下的那份为准。确认改动没问题后可以删 |
| `05.2026-11-21-对话列表三层架构-重构前.md` | **（备份，不是讨论）** `docs/规范与定义/02.对话列表三层架构.md` 在 2026-11-21 修正 §1.3 / §2 / §5（消息存储、IPC 通道名、代码落点）之前的原件，仍是 v1.0 的内容。**它不是规范**，冲突时一律以 `规范与定义/` 下的那份为准。确认改动没问题后可以删 |

> 对话链路的正式文档已归档进 `docs/开发计划/01.已完成-对话链路/`（V1–V5），讨论目录里不再保留它们的备份。

### 4.6 `docs/暂存/` —— 未经要求不得查看

这里放的是用户自己的零散记录，**没有用户明确要求就不能打开、不能引用、不能据此行动**。不做索引。

---

## 5. 文档维护约定

1. **先确认，再动笔**：生成或修改任何文档（含本文件）之前，先向用户确认是否要动手，得到同意后才写。目的是避免「代码还没对、文档先改偏」的连锁偏差。
   例外，不必再问：同一件事已获同意后，跟着更新 §4 的索引；§5.6 讨论文档到点追加。
2. **索引跟随更新**：往 `docs/规范与定义/`、`docs/开发计划/`、`docs/待实现/`、`docs/调研/`、`docs/讨论/` 新增文件（或新增计划、新版本、新条目）时，**必须同步更新本文件第 4 节的索引**，保持可检索。
3. **`docs/暂存/` 例外**：不建索引；向其中增删文件不需要更新本文件。
4. **编号规则**：文件名用 `01.xxx.md`、`02.xxx.md` 顺序编号，新增文档接在同类末尾；讨论文档用 `01.YYYY-MM-DD-主题.md`，待实现用 `01.TODO-发起-问题.md` / `02.BUG-实现-问题.md`。
5. **归类规则**：已确定的要求/规范 → `规范与定义`；讨论定稿、要落地实现的 → `开发计划`；开发中发现的待办与缺陷 → `待实现`；外部调研与预研 → `调研`；正在讨论、还没定论的 → `讨论`；零散想法与草稿 → `暂存`。
6. **讨论文档（`docs/讨论/`）的玩法**：
   - **什么时候建**：对话内容是针对某个东西的**讨论**（而不是"检查代码/改文件/跑命令"这类指示）时才有必要；且必须**用户同意**才创建。
   - **文档长什么样**：固定头部写三条——创建时间、主题、状态（讨论中 / 已拍板）；正文按「结论 / 分歧 / 未定」三段往下追加。
   - **怎么写**：只追加、不覆盖，按时间顺序往下贴，别把讨论过程压成一段结论。
   - **更新节奏**：以**建文档之后**的对话计数——用户每发 **5 条消息**算一个周期。满 5 条时，在当轮回复最后直接输出一句「即将更新讨论文档」；用户不阻拦，下一次回复就把这几轮内容整理进文档（追加），计数归零。建文档之前的讨论，在建文档时一次性整理进去，不重复计入。用户明确叫停则不写，等下一次。到点就写，不必逐次征求同意。
   - **去哪儿**：用户明确拍板后，才决定归档进 `规范与定义` / `调研` / `暂存`；没拍板就一直放在 `讨论/` 等整理，不要自行归位、也不要据此当成定论去改代码。
7. **同一讨论被拆成多个对话（分支）**：
   - 症状：正写着，发现文档被人改过、或者内容已经和你手上这轮讨论对不上——很可能是另一个对话在动同一个文件。
   - **别接着写，也别回滚覆盖。** 先停下来问用户：当前这条算**主分支**（继续用原文件名），还是**新分支**？
   - 主分支：继续在原文件上追加。
   - 新分支：把原文档整份**拷贝**一份，文件名在原文件名后接分支要点，形如 `01.2026-11-12-记忆分层-双时钟取舍.md`，之后这条对话只写这份新文件。
   - 分支文档同样算新增文件：照常进 §4 索引，描述后面标注「（分支：要点）」。
   - 不要自行判断哪边是主线，也不要把两边的改动手工合并。

8. **改版前先留原件**：要「对齐 / 重写」一份已有文档时，先把原文件整份拷到 `docs/讨论/`，文件名后接 `-重构前`（或对应的改动要点），再改原件。
   - **不另建备份目录**——历史版本一律留在 `讨论/`，跟分支文档同一套做法。
   - 拷贝件进 §4 索引，描述标「（备份，不是讨论）」，并注明它是哪一份的原件、什么时候的。
   - **`docs/` 除 `docs/暂存` 外都在 git 里**（`data`、`log` 被 `.gitignore` 忽略；`git ls-files` 里中文路径会显示成八进制转义）。已跟踪文件的改动能查 `git diff`，但**新建未提交的文件、以及已删除文件的内容取不回**；而且规范目录本身不存历史版本——所以改版前拷一份原件仍是最直接的手段。
   - 例外：`AGENTS.md` 本身在 git 里，靠 git 回退，不用拷。

9. **开发计划（`docs/开发计划/`）的玩法**——把讨论结果转成实现目标：
   - **结构**：每个计划一个子目录，命名 `序号.开发状态-目标`；子目录里一个 `README.md`，加 `V1/`、`V2/`、`V3/`…… 版本目录，每一版放该版的目标文档。
   - **开发状态**：四个取值 `未实现` / `开发中` / `已完成` / `废弃`，写在目录名里（例：`01.已完成-对话链路`、`02.未实现-语音接入`）。
     - 状态推进（未实现 → 开发中 → 已完成）时**重命名目录**，并同步更新 §4 索引。
     - 标 `废弃` 的计划**保留不删**，只靠目录名标出来。
   - **README.md 写三块**：
     - **版本清单**：每版一行——版本号、**创建时间**、这一版是什么、相对上一版改了什么。只写「V2：定稿」这种标签不够；创建时间取版本目录建立的时间，同批归档的几版时间会相同，照实写。
     - **基准目标**：定稿版本（实现方向以它为准，注明是哪个版本）。
     - **当前版本**：现在该用哪一版文档，一般是清单里最新的一版。
   - **从讨论转过来**：讨论定稿、准备落地时，以讨论结论为基准目标和当前版本，建 `V1/` 放下目标文档，写好 README。
   - **改版**：用户要求改文档时**不动旧版本**——新建 `V2/`（或下一个序号）放改后的文档，README 补一行变化、把当前版本改成 V2；随后判断这次改动是否动摇了基准目标，动了就**提出更新基准目标的建议**，等用户同意再改。
   - **旧版本永不删除、不覆盖**，只增不改。
   - 建计划、发新版都要用户同意（见 §5.1）。

10. **待实现（`docs/待实现/`）的玩法**——TODO 与 BUG 的清单：
    - **命名**：`序号.(TODO|BUG)-状态-问题`，序号从 `01` 起、一个文件一条；`00.总览.md` 固定存在，不参与编号。
    - **状态**：`发起` / `实现` / `完成`，写在文件名里。状态变了就改文件名，同步更新 `00.总览.md` 和 §4 索引。
    - **正文五部分**：问题内容（什么问题、怎么发现的）→ 原因 → 整改措施 → 发起时间（精确到秒）→ 预计实施阶段（`后期` / `XX 功能实现后` / 具体时间，允许模糊）。
    - **总览**：`00.总览.md` 一行一条——问题概述（简短）、发起时间、状态；增条目、改状态都要同步维护。
    - 记进清单不等于获准开工：动手改代码仍按 §0，新建条目 / 改状态按 §5.1 先征求同意。

---

## 6. 基础技术栈

分两层看：**原生层**是项目骨架，脚手架自带、基本不动；**追加层**是为了做界面额外装的，会随需要增减。两层都只描述现状，不代表最终选型（见 §1）。

### 6.1 项目原生层（骨架）

| 项 | 说明 |
| --- | --- |
| Electron | 桌面容器，标准三进程模型（main / preload / renderer） |
| electron-vite | 一套配置同时构建 main / preload / renderer；开发时渲染层走 Vite dev server，带 HMR |
| Vite | 渲染层构建器，由 electron-vite 驱动 |
| TypeScript | 全项目 TS。三份配置：根 `tsconfig.json` 只做引用聚合与别名声明（`@core` / `@main` / `@renderer` / `@shared`），实际编译配置在 `tsconfig.node.json`（main / preload / core / shared）与 `tsconfig.web.json`（renderer + shared + preload 类型声明） |
| React | 渲染层 UI 框架，配 react-dom |
| electron-builder | 打包，配置在 `electron-builder.yml`，产物在 `out/` |
| @electron-toolkit | utils（窗口与 dev 判断）、preload（暴露 `window.electron`）、tsconfig（共享基座） |
| pnpm | 包管理（`pnpm-lock.yaml`、`pnpm-workspace.yaml`） |
| ESLint + Prettier | 代码规范（`@electron-toolkit` 规则集）与格式化，另有 `.editorconfig` |

原生配置约定：路径别名分两侧——渲染层用 `@renderer`（→ `src/renderer/src`）与 `@shared`；node 侧（main / preload / core）用 `@core`、`@main` 与 `@shared`。裸 `@core` / `@main` 精确落到各自的**出口文件** `src/core/export.ts` / `src/main/export.ts`（子路径 `@core/*` / `@main/*` 仍走目录），因为这两个目录里没有仅供外部导入的 `index.ts` 语义。加别名要同时改 `electron.vite.config.ts` 和 tsconfig（`tsconfig.node.json` 或 `tsconfig.web.json`），只改一处会出现「能跑但类型报错」或反之。

常用命令：`pnpm dev` 开发、`pnpm typecheck`（node + web 两侧）、`pnpm lint`、`pnpm format`、`pnpm build` 构建、`pnpm build:unpack`（仅目录产物）、`pnpm build:win` / `pnpm build:mac` / `pnpm build:linux` 打各平台安装包。

### 6.2 追加依赖层（为开发额外引入）

| 依赖 | 用途 |
| --- | --- |
| langchain | 模型工厂，实际只用了 `initChatModel` 一个入口（`core/llm/model.ts`）拿到 `BaseChatModel`；`createAgent` / `streamEvents` 主动放弃——它从「agent 框架」降级成「模型 SDK 的一层薄封装」。自检脚本里还从它 import 了 `AIMessage` / `HumanMessage` 做断言 |
| @langchain/langgraph | **对话图本体**：`StateGraph` + `Annotation` / `MessagesAnnotation`（`core/graph/state.ts`、`chat.ts`），编译时挂 checkpointer，`stream(..., { streamMode: 'messages' })` 出流、`getState()` 取历史、`updateState()` 写中断消息 |
| @langchain/langgraph-checkpoint | 自实现 checkpointer 的基座：`BaseCheckpointSaver`、`TASKS`、`WRITES_IDX_MAP`、`copyCheckpoint`、`writesSortKey` / `compareWritesSortKeys`、`maxChannelVersion`（`core/graph/saver.ts`）。**表名换成 `hy_checkpoints` / `hy_writes` 是自己抄官方实现改的**，官方一升级就要对着核一遍 |
| @langchain/core | `BaseChatModel` / `BaseMessage` 类型与 `HumanMessage` / `AIMessage` / `SystemMessage` 类，以及 `RunnableConfig`。消息在整条链路上就是 LangChain 消息本身，只有给渲染层看时才投影成 `MessageView`（`core/utils/mappingMessage.ts`，**单向**） |
| @langchain/openai | **代码里没有直接 import**。由 `initChatModel(..., { modelProvider: 'openai' })` 在运行时按名加载，负责 OpenAI 兼容协议的收发 |
| better-sqlite3（+ `@types/better-sqlite3`） | SQLite 驱动，同步 API。`main/database/index.ts` 用 `await import()` 延迟加载（原生模块只能按 Electron ABI 编译，纯 Node 下加载会崩），业务表与 checkpoint 表共用这一个连接 |
| dotenv | 读项目根的 `.env`（`API_URL` / `API_KEY` / `API_MODEL`）。只有 `main/index.ts` 里 `import 'dotenv/config'` |
| react-markdown + remark-gfm | 助手消息的 markdown 渲染（`MessageBlockText.tsx`）。没装 `@tailwindcss/typography`，样式用 `[&_x]:` 手写，复用项目 CSS 变量 |
| @shadcn/react | shadcn 的新版组件注册表。`components/ui/message-scroller.tsx` 从 `@shadcn/react/message-scroller` 引入——是 `components/ui/` 里唯一依赖运行时包的一个 |
| clsx | 类名条件拼接，`MessageList.tsx` 直接用了；`cn`（`@renderer/lib/utils`）是另一条路，两者并存 |
| tsx | 跑 core 的验证脚本（`pnpm test` → `tsx src/core/test/test.ts`），不进打包产物 |
| react-router | 路由，用 `createHashRouter`（hash 路由，打包后按 `file://` 加载也不会 404） |
| tailwindcss + @tailwindcss/vite | 样式，走 Vite 插件，没有 `tailwind.config`，入口是 `src/renderer/src/assets/main.css` |
| shadcn | 组件脚手架，配置在 `components.json`（base-nova 风格、CSS 变量、别名指向 `@renderer/components`） |
| @base-ui/react | shadcn 底座的无样式组件 |
| class-variance-authority | 组件变体（variant）声明 |
| cn | 类名合并，`@renderer/lib/utils` 只是把它转出 |
| lucide-react | 图标 |
| tw-animate-css | Tailwind 动画工具类 |
| zod | **已装、当前代码无引用**（`package.json` 有，`src` 下查不到 import）。留着不动，记录在此以免下次误判「方案已采纳」 |
| @langchain/langgraph-checkpoint-sqlite | **已装、当前代码无引用**。官方 SQLite checkpointer，表名写死 `checkpoints` / `writes` 且不可配，与「所有表统一 `hy_` 前缀」冲突，所以 `core/graph/saver.ts` 照它抄了一份自己实现；这个包只是抄写时的对照物 |

### 6.3 以后接入新依赖时

原则只有一条：**只记录已经真正装上的东西。**

- 依据是实际证据：`package.json`、`pnpm-lock.yaml`、代码或配置里真实的引用。
- 用户说「打算装 / 要装某个东西」**不算依据**——可能最后没装，写进来就成了假事实。
- 只有这两种情况才更新本节：① 你读代码、排查时**确认它已经装上了**；② 用户**明确说了已经安装**。若用户说已装、但配置和 lockfile 里查不到，先问清楚，别急着记。
- 无论哪种，都**先向用户提出更新建议**（加什么、归原生层还是追加层、是否需要调整分层或目录），用户同意后才补进本节。
- 依赖被移除、替换或降级时同样走这个流程：先提建议、同意了再改表。
- 不要自行往表里添条目，也不要因为见到某个包就默认它已被采纳成方案。
