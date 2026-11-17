interface Props {
  text: string
}
export default function MessageBlockText({ text }: Props): React.JSX.Element {
  return <div className="whitespace-pre-wrap">{text}</div>
}
