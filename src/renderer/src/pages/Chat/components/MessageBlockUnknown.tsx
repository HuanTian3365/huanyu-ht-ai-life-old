interface Props {
  rawType: string
  raw: unknown
}
export default function MessageBlockUnknown({ rawType, raw }: Props): React.JSX.Element {
  return (
    <div title={typeof raw === 'string' ? raw : JSON.stringify(raw)}>
      [不支持的内容类型: {rawType}]
    </div>
  )
}
