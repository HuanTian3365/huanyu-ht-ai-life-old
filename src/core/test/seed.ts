/**
 * 往真实数据库插假数据，用来在界面上肉眼验证各种 block 的渲染。
 * 跑法（必须在项目根目录）：pnpm tsx src/core/test/seed.ts
 *
 * 会先清空目标对话的旧消息再重插，可重复运行。
 * 与 core/test/test.ts 的区别：那个用 ':memory:'，这个改 data/workSpace.db。
 */
import { join } from 'node:path'
import { closeDb, getRepository, openDb } from '@core'
import type { NewMessageInput } from '@shared/types/messages'

const db = await openDb(join(process.cwd(), 'data', 'workSpace.db'))
const repo = getRepository()

/** 拿一个对话来放数据；库是空的就新建一个未分组对话 */
const conversations = await repo.listConversations()
const conv = conversations[0] ?? (await repo.createConversation(null))

// 先清空，保证重复跑不会累积
db.prepare('DELETE FROM hy_message WHERE conversation_id = ?').run(conv.id)

const toolCallId = 'call_seed_read_file'
const toolCallId2 = 'call_seed_run_cmd'

/** 前 10 条走 repository，模拟正常写入路径 */
const seed: NewMessageInput[] = [
  // 1. 普通用户消息
  {
    role: 'user',
    content: [{ type: 'text', text: '你好，帮我看看这个项目的结构' }]
  },
  // 2. 思考 + 正文
  {
    role: 'assistant',
    content: [
      { type: 'reasoning', text: '用户想知道项目结构，我先读一下根目录的 README。' },
      { type: 'text', text: '好，我先看一下项目根目录。' }
    ],
    metadata: { model: 'deepseek-flash', provider: 'deepseek-official', durationMs: 1240 }
  },
  // 3. 工具调用
  {
    role: 'assistant',
    content: [
      { type: 'tool-call', id: toolCallId, name: 'readFile', arguments: '{"path":"README.md"}' }
    ],
    metadata: { model: 'deepseek-flash', turn: 1, step: 1 }
  },
  // 4. 工具成功结果
  {
    role: 'tool',
    toolCallId,
    content: [{ type: 'text', text: '# ai-life-huanyu\n\n一个独立桌面软件：启动后就是「她」。' }],
    metadata: { isError: false, durationMs: 8 }
  },
  // 5. 第二个工具调用
  {
    role: 'assistant',
    content: [
      {
        type: 'tool-call',
        id: toolCallId2,
        name: 'pwsh',
        arguments: '{"command":"Get-ChildItem -Force"}'
      }
    ],
    metadata: { model: 'deepseek-flash', turn: 1, step: 2 }
  },
  // 6. 工具失败结果（超时）
  {
    role: 'tool',
    toolCallId: toolCallId2,
    content: [{ type: 'text', text: 'Error: tool call timed out after 30000ms' }],
    metadata: { isError: true, code: 'TOOL_TIMEOUT', durationMs: 30000 }
  },
  // 7. 模型调用失败
  {
    role: 'assistant',
    content: [
      {
        type: 'error',
        message: 'Request failed with status 429: rate limit exceeded',
        source: 'model'
      }
    ],
    status: 'error',
    metadata: { model: 'deepseek-flash' }
  },
  // 8. 多行文本（验证 whitespace-pre-wrap）
  {
    role: 'assistant',
    content: [
      {
        type: 'text',
        text: '目录大概是这样：\n\n- src/core：AI 核心\n- src/main：接线层\n- src/renderer：界面\n\n每一层都只依赖下一层。'
      }
    ]
  },
  // 9. system 消息（重复调用提醒）
  {
    role: 'system',
    content: [
      { type: 'text', text: '你已经连续 3 次用完全相同的参数调用 pwsh，确认是否真的需要再试一次。' }
    ]
  },
  // 10. 长用户消息（验证气泡换行与宽度）
  {
    role: 'user',
    content: [
      {
        type: 'text',
        text: '这一段是故意写长的，用来检查气泡在长文本下会不会撑破容器、换行是否自然、行高是否一致。如果这段文字超出了气泡应有的宽度，说明 max-width 没有生效；如果它被截断而不是换行，说明没有开 whitespace-pre-wrap 或者用了 truncate。'
      }
    ]
  }
]

for (const message of seed) {
  await repo.appendMessage(conv.id, message)
}

// 11. 脏数据：模拟旧版本写进库的未知 block，走 SQL 绕过类型校验
db.prepare(
  `INSERT INTO hy_message (id, conversation_id, seq, role, content, status, created_at)
   VALUES (?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM hy_message WHERE conversation_id = ?), 'assistant', ?, 'done', ?)`
).run(
  'seed-dirty-block',
  conv.id,
  conv.id,
  '[{"type":"tool-result","callId":"old-1","content":[{"type":"text","text":"旧版本的格式"}]}]',
  Date.now()
)

const total = await repo.listMessages(conv.id)
console.log(`\n已写入 ${total.length} 条消息到对话：${conv.id}`)
console.log('对话标题：' + conv.title)
console.log('\n打开应用，点这个对话即可看到各种 block 的渲染效果。')
console.log('其中最后一条是未知类型，界面应显示「不支持的内容类型」。\n')

closeDb()
