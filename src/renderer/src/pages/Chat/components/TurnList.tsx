import type { TurnMessage } from '@shared/types/newMessages'
import TurnItem from './TurnItem'

interface Props {
  turns: TurnMessage[]
}

/** 历史轮列表：一轮一块，轮与轮之间留出间隔 */
export default function TurnList({ turns }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      {turns.map((turn) => (
        <TurnItem key={turn.id} turn={turn} />
      ))}
    </div>
  )
}
