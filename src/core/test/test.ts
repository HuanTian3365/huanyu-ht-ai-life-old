/**
 * core 层自检脚本。
 * 跑法：pnpm test（= tsx src/core/test/test.ts）
 *
 * 只用 node:assert，不引入测试框架。断言失败直接抛错，进程退出码非 0。
 * 数据库用 ':memory:'，不碰 data/ 下的真实库。
 */
import assert from 'node:assert/strict'
import { parseBlocks, parseBlocksFromText } from '../message/blocks'
import { toChatMessage } from '../message/projection'
import { AIMessage, HumanMessage } from 'langchain'
import type { ContentBlock } from '@shared/types/messages'

/** 打印一条通过的检查项 */
function ok(name: string): void {
  console.log(`  ✓ ${name}`)
}

/** 取 block 的降级标识，方便断言 */
function rawTypeOf(block: ContentBlock): string {
  return block.type === 'unknown' ? block.rawType : `<${block.type}>`
}

console.log('\n[1] parseBlocks / parseBlocksFromText')

// 空值给空数组，不是降级成 unknown——库里 content 为空是合法的
assert.deepEqual(parseBlocks(null), [])
assert.deepEqual(parseBlocks(undefined), [])

// 整个字段不是数组：降级成一个 unknown，raw 保留原值便于排查
const notArray = parseBlocks('oops')
assert.equal(notArray.length, 1)
assert.equal(rawTypeOf(notArray[0]), '<not-array>')
assert.equal((notArray[0] as { raw: unknown }).raw, 'oops')

// 数组里逐个校验：坏一个不影响其他的
const dirty = parseBlocks([
  { type: 'text', text: '正常' },
  'a string',
  null,
  { noType: true },
  { type: 42 },
  { type: 'future-type', foo: 1 }
])
assert.equal(dirty.length, 6)
assert.deepEqual(dirty[0], { type: 'text', text: '正常' })
assert.equal(rawTypeOf(dirty[1]), '<not-object>')
assert.equal(rawTypeOf(dirty[2]), '<not-object>')
assert.equal(rawTypeOf(dirty[3]), '<missing>')
assert.equal(rawTypeOf(dirty[4]), '<invalid-type>')
// 未知但合法的 type 保留原值：以后加新 block 时，界面能显示到底是哪一种
assert.equal(rawTypeOf(dirty[5]), 'future-type')
ok('脏数据降级：非数组 / 非对象 / 缺 type / type 非字符串 / 未知 type')

// JSON 解码失败不抛，降级成 unknown 并保留原文
const broken = parseBlocksFromText('{ not json')
assert.equal(broken.length, 1)
assert.equal(rawTypeOf(broken[0]), '<invalid-json>')
assert.equal((broken[0] as { raw: unknown }).raw, '{ not json')

// 正常 JSON 走通
assert.deepEqual(parseBlocksFromText('[{"type":"text","text":"hi"}]'), [
  { type: 'text', text: 'hi' }
])
ok('parseBlocksFromText：解码失败降级、正常 JSON 解析')

console.log('\n[2] toChatMessage 投影（LangChain 消息 → 界面用的 MessageView）')

// 助手消息：reasoning 提到最前、正文其次、tool-call 最后；状态与用量从旁路字段读
const ai = new AIMessage({
  id: 'm2',
  content: '读完了',
  tool_calls: [{ id: 'call_1', name: 'readFile', args: { path: 'README.md' }, type: 'tool_call' }],
  additional_kwargs: { reasoning_content: '先读文件', status: 'aborted' },
  response_metadata: { model_name: 'test-model', model_provider: 'openai' },
  usage_metadata: { input_tokens: 10, output_tokens: 5, total_tokens: 15 }
})

const projected = toChatMessage(ai, { conversationId: 'c', seq: 2 })
assert.equal(projected.role, 'assistant')
assert.equal(projected.id, 'm2')
assert.equal(projected.seq, 2)
assert.equal(projected.status, 'aborted')
assert.equal(projected.metadata?.model, 'test-model')
assert.equal(projected.metadata?.provider, 'openai')
assert.equal(projected.metadata?.usage?.inputTokens, 10)
assert.equal(projected.metadata?.usage?.totalTokens, 15)
assert.deepEqual(
  projected.content.map((block) => block.type),
  ['reasoning', 'text', 'tool-call']
)
assert.equal((projected.content[2] as { id: string }).id, 'call_1')
ok('reasoning / text / tool-call 的顺序，以及 status / model / usage 的投影')

// 用户消息没有 id 时用「会话:序号」兜底，保证每次投影出来的 id 都一样
const human = toChatMessage(new HumanMessage({ content: '你好' }), {
  conversationId: 'c',
  seq: 1
})
assert.equal(human.role, 'user')
assert.equal(human.id, 'c:1')
assert.deepEqual(human.content, [{ type: 'text', text: '你好' }])
ok('用户消息投影；缺 id 时用 会话:序号 兜底')

// 什么都没有的消息不能落成空气泡，要补一个 error block
const empty = toChatMessage(new AIMessage({ id: 'm3', content: '' }), {
  conversationId: 'c',
  seq: 3
})
assert.equal(empty.content.length, 1)
assert.equal(empty.content[0].type, 'error')
ok('空消息补 error block')

console.log('')
