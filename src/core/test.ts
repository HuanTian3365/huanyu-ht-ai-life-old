import { openDb, getRepository, closeDb } from './db'

openDb(':memory:')
const repository = getRepository()

console.log('scopes:', await repository.listScopes())
const ws = await repository.createWorkspace('E:/Projects/Personal/ai-life-huanyu')
console.log('workspace:', ws)
console.log('重复登记:', await repository.createWorkspace('E:/Projects/Personal/ai-life-huanyu'))

console.log('未分组1:', (await repository.createConversation(null)).sortIndex) // 0
console.log('未分组2:', (await repository.createConversation(null)).sortIndex) // -1
console.log('组内1:', (await repository.createConversation(ws.id)).sortIndex) // 0
console.log('组内2:', (await repository.createConversation(ws.id)).sortIndex) // -1

console.log('对话:', await repository.listConversations())
closeDb()
