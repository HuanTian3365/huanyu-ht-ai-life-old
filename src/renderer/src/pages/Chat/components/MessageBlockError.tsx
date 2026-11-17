interface Props {
  source: string
  message: string
}
export default function MessageBlockError({ source, message }: Props): React.JSX.Element {
  return (
    <div className="text-red-600">
      {source}: {message}
    </div>
  )
}
