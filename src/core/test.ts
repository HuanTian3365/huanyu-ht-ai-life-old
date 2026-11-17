/**
 * core 层自检脚本。
 * 跑法：pnpm test（= tsx src/core/test.ts）
 *
 * 只用 node:assert，不引入测试框架。断言失败直接抛错，进程退出码非 0。
 * 数据库用 ':memory:'，不碰 data/ 下的真实库。
 */
import assert from 'node:assert/strict'
import { parseBlocks, parseBlocksFromText } from './blocks'
import { closeDb, getRepository, openDb } from './db'

/** 打印一条通过的检查项 */
function ok(name: string): void {
  console.log(`  ✓ ${name}`)
}

/* ==================== 一、block 解析（纯函数） ==================== */
console.log('\n[1] parseBlocks / parseBlocksFromText')

assert.deepEqual(parseBlocks(null), [])
assert.deepEqual(parseBlocks(undefined), [])
ok('null / undefined → []')

assert.deepEqual(parseBlocks('abc'), [{ type: 'unknown', rawType: '<not-array>', raw: 'abc' }])
ok('非数组 → 单个 unknown block')

assert.deepEqual(parseBlocks([{ type: 'text', text: 'hi' }, { type: 'weird', x: 1 }]), [
  { type: 'text', text: 'hi' },
  { type: 'unknown', rawType: 'weird', raw: { type: 'weird', x: 1 } }
])
ok('已知 type 原样保留、未知 type 降级')

assert.deepEqual(parseBlocks([{}]), [{ type: 'unknown', rawType: '<missing>', raw: {} }])
ok('缺 type → <missing>')

assert.deepEqual(parseBlocks([null, { type: 123 }]), [
  { type: 'unknown', rawType: '<not-object>', raw: null },
  { type: 'unknown', rawType: '<invalid-type>', raw: { type: 123 } }
])
ok('非对象 / type 非字符串 → 降级')

assert.deepEqual(parseBlocksFromText('not json'), [
  { type: 'unknown', rawType: '<invalid-json>', raw: 'not json' }
])
ok('非法 JSON → <invalid-json>')

assert.deepEqual(parseBlocksFromText('[{"type":"text","text":"hi"}]'), [
  { type: 'text', text: 'hi' }
])
ok('合法 JSON → 解析成 block 数组')

/* ==================== 二、消息存储 ==================== */
console.log('\n[2] hy_message 读写')

const db = openDb(':memory:')
const repo = getRepository()

try {
  // 工作区列表能查（防 ORDER BY 用错列名这类错误）
  const scopes = await repo.listScopes()
  const workspaces = await repo.listWorkspaces()
  assert.equal(workspaces.length, scopes.length) // 每个 scope 各一条「未分组」
  assert.ok(workspaces.every((w) => w.defaultFlag))
  ok('listWorkspaces 可查询')

  const conv = await repo.createConversation(null)

  const m1 = await repo.appendMessage(conv.id, {
    role: 'user',
    content: [{ type: 'text', text: '你好' }]
  })
  const m2 = await repo.appendMessage(conv.id, {
    role: 'assistant',
    content: [{ type: 'text', text: '你好呀' }]
  })
  const m3 = await repo.appendMessage(conv.id, {
    role: 'tool',
    toolCallId: 'call_1',
    content: [{ type: 'text', text: 'ok' }],
    metadata: { isError: false, durationMs: 12 }
  })

  assert.deepEqual([m1.seq, m2.seq, m3.seq], [1, 2, 3])
  ok('seq 从 1 起单调递增')

  assert.ok(m1.id !== m2.id && m1.id !== m3.id)
  assert.equal(m1.conversationId, conv.id)
  ok('id 唯一、conversationId 正确')

  const list = await repo.listMessages(conv.id)
  assert.equal(list.length, 3)
  assert.deepEqual(
    list.map((m) => m.role),
    ['user', 'assistant', 'tool']
  )
  ok('listMessages 按 seq 升序')

  assert.deepEqual(list[0].content, [{ type: 'text', text: '你好' }])
  ok('content 往返：读回来是数组，不是字符串')

  assert.equal(list[2].toolCallId, 'call_1')
  assert.deepEqual(list[2].metadata, { isError: false, durationMs: 12 })
  ok('toolCallId / metadata 往返正确')

  assert.equal(list[0].toolCallId, null)
  assert.equal(list[0].metadata, null)
  ok('无值字段落成 null')

  // 脏数据：绕过 repository 直接插一条未知 block
  db.prepare(
    `INSERT INTO hy_message (id, conversation_id, seq, role, content, status, created_at)
     VALUES (?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM hy_message WHERE conversation_id = ?), 'assistant', ?, 'done', ?)`
  ).run('dirty-1', conv.id, conv.id, '[{"type":"weird"}]', Date.now())

  const dirty = await repo.listMessages(conv.id)
  assert.equal(dirty.length, 4)
  assert.deepEqual(dirty[3].content, [
    { type: 'unknown', rawType: 'weird', raw: { type: 'weird' } }
  ])
  ok('库里的未知 block 降级成 unknown')

  // 预生成 id + 非默认 status
  const presetId = 'preset-id-1'
  const m5 = await repo.appendMessage(conv.id, {
    id: presetId,
    role: 'assistant',
    content: [{ type: 'text', text: '半截回复' }],
    status: 'aborted'
  })
  assert.equal(m5.id, presetId)
  assert.equal(m5.status, 'aborted')
  ok('传入 id 被采用、status 可写')

  // 追加消息会推进对话的 updated_at（侧栏「最近更新」排序依赖它）
  const beforeAppend = (await repo.listConversations()).find((c) => c.id === conv.id)
  await repo.appendMessage(conv.id, {
    role: 'user',
    content: [{ type: 'text', text: '时间戳' }]
  })
  const afterAppend = (await repo.listConversations()).find((c) => c.id === conv.id)
  assert.ok(beforeAppend !== undefined && afterAppend !== undefined)
  assert.ok(afterAppend.updatedAt >= beforeAppend.updatedAt)
  ok('appendMessage 推进对话 updated_at')

  // 级联删除
  db.prepare('DELETE FROM hy_conversation WHERE id = ?').run(conv.id)
  assert.deepEqual(await repo.listMessages(conv.id), [])
  ok('删对话连带删消息（ON DELETE CASCADE）')
} finally {
  closeDb()
}

console.log('\n全部通过 ✅\n')
