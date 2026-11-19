/**
 * 手动验证 agent loop：跑一次真实模型调用。
 * 跑法（项目根目录）：pnpm tsx src/core/test/chat.ts "你好"
 *
 * 用内存库，不污染 data/workSpace.db，每次跑都是一个干净对话。
 * 与 core/test/test.ts 的区别：那个离线、确定性；这个要网络和 API_KEY。
 */
import 'dotenv/config'
import { sendMessage } from '../agent/loop'
import { closeDb, getRepository, openDb } from '../db'

const prompt = process.argv[2] ?? '你好，简单介绍一下你自己'

openDb(':memory:')
const repo = getRepository()

try {
  const conv = await repo.createConversation(null)

  console.log(`\n用户：${prompt}\n`)

  const started = Date.now()
  let failed: unknown = null
  try {
    await sendMessage(conv.id, prompt, (event) => {
      if (event.type === 'assistant-delta') {
        // 不换行，让字一个一个连起来
        process.stdout.write(event.text)
      } else {
        // 其他事件只打印类型，确认顺序
        console.log(`\n[${event.type}]`)
      }
    })
  } catch (err) {
    failed = err
  }
  const elapsed = Date.now() - started

  const messages = await repo.listMessages(conv.id)

  console.log(`—— 共 ${messages.length} 条消息，耗时 ${elapsed}ms ——\n`)
  for (const message of messages) {
    const text = message.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n')

    console.log(`[seq ${message.seq}] ${message.role}  status=${message.status}`)
    if (text.length > 0) console.log(text)
    if (message.metadata !== null) console.log(JSON.stringify(message.metadata))
    console.log('')
  }

  if (failed !== null) {
    console.log('调用失败：', failed instanceof Error ? failed.message : failed)
  }

  if (!messages.some((m) => m.role === 'assistant')) {
    console.log('⚠ 库里没有 assistant 消息——loop 还没把模型回复落库。')
  }
} finally {
  closeDb()
}
