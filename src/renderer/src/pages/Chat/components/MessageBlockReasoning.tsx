interface Props {
  text: string
}
export default function MessageBlockReasoning({ text }: Props): React.JSX.Element {
  return <div className="text-muted-foreground text-sm">[思考]: {text}</div>
}
