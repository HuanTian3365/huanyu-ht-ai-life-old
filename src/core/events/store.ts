import { promises as fs } from 'node:fs'
import { dirname } from 'node:path'
import type { StoredEvent } from '../../shared/events'

export interface EventStore {
  append(event: StoredEvent): Promise<void>
  readAll(): Promise<StoredEvent[]>
}

/** M0 用 JSONL：一行一个事件，追加写，天然 append-only */
export class JsonlEventStore implements EventStore {
  private queue: Promise<void> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  append(event: StoredEvent): Promise<void> {
    // 串行化：并发 append 时不会把两行写交错
    this.queue = this.queue.then(async () => {
      await fs.mkdir(dirname(this.filePath), { recursive: true })
      await fs.appendFile(this.filePath, JSON.stringify(event) + '\n', 'utf8')
    })
    return this.queue
  }

  async readAll(): Promise<StoredEvent[]> {
    let raw: string
    try {
      raw = await fs.readFile(this.filePath, 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []  // 第一次运行没有文件
      throw err
    }
    const events: StoredEvent[] = []
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      try {
        events.push(JSON.parse(line) as StoredEvent)
      } catch {
        // 极端情况：进程被杀导致最后一行写了一半 → 跳过坏行，不炸整个历史
      }
    }
    return events
  }
}
