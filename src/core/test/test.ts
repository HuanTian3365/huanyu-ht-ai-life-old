/**
 * core 层自检脚本。
 * 跑法：pnpm test（= tsx src/core/test/test.ts）
 *
 * 只用 node:assert，不引入测试框架。断言失败直接抛错，进程退出码非 0。
 * 数据库用 ':memory:'，不碰 data/ 下的真实库。
 */
import assert from 'node:assert/strict'
import { toProviderMessages } from '../agent/projection'
import { buildContext } from '../memory/build'
import { AIMessage, ToolMessage } from 'langchain'
import type { ChatMessage } from '../../shared/types/messages'

/** 打印一条通过的检查项 */
function ok(name: string): void {
  console.log(`  ✓ ${name}`)
}

/* ==================== 一、block 解析（纯函数） ==================== */
/* ==================== 四、上下文组装 ==================== */
console.log('\n[4] projection / buildContext')

const history: ChatMessage[] = [
  {
    id: '1',
    conversationId: 'c',
    seq: 1,
    role: 'user',
    content: [{ type: 'text', text: '读一下 README' }],
    status: 'done',
    toolCallId: null,
    metadata: null,
    createdAt: 1
  },
  {
    id: '2',
    conversationId: 'c',
    seq: 2,
    role: 'assistant',
    content: [
      { type: 'reasoning', text: '思考' },
      { type: 'tool-call', id: 'call_1', name: 'readFile', arguments: '{"path":"README.md"}' }
    ],
    status: 'done',
    toolCallId: null,
    metadata: null,
    createdAt: 2
  },
  {
    id: '3',
    conversationId: 'c',
    seq: 3,
    role: 'tool',
    toolCallId: 'call_1',
    content: [{ type: 'text', text: '# 标题' }],
    status: 'done',
    metadata: { isError: false },
    createdAt: 3
  },
  {
    id: '4',
    conversationId: 'c',
    seq: 4,
    role: 'assistant',
    content: [{ type: 'unknown', rawType: 'weird', raw: {} }],
    status: 'done',
    toolCallId: null,
    metadata: null,
    createdAt: 4
  }
]

const provider = toProviderMessages(buildContext(history))

assert.equal(provider.length, 3) // 第 4 条被跳过
assert.equal(provider[0].getType(), 'human')
assert.equal(provider[1].getType(), 'ai')
assert.deepEqual((provider[1] as AIMessage).tool_calls?.[0], {
  id: 'call_1',
  name: 'readFile',
  args: { path: 'README.md' },
  type: 'tool_call'
})
assert.equal(provider[2].getType(), 'tool')
assert.equal((provider[2] as ToolMessage).tool_call_id, 'call_1')
ok('role 映射、tool-call 转换、空消息跳过')
