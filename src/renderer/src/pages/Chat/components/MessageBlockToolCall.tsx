interface Props {
  name: string
  arg: string
}

export default function MessageBlockToolCall({ name, arg }: Props): React.JSX.Element {
  return (
    <div className="font-mono text-sm">
      调用 {name}({arg})
    </div>
  )
}
