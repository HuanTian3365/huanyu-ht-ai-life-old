import { Button } from '@renderer/components/ui/button'
import { SidebarGroupLabel } from '@renderer/components/ui/sidebar'
import { FolderPlus } from 'lucide-react'

interface Props {
  label: string
  onAddWorkspace: () => Promise<void>
}
export default function SidebarSessionHeader({ label, onAddWorkspace }: Props): React.JSX.Element {
  return (
    <SidebarGroupLabel>
      <div className="w-full flex justify-between items-center">
        {label}
        <div className="flex justify-end gap-2">
          <Button
            size={'lg'}
            variant="link"
            className={'p-0'}
            onClick={() => {
              onAddWorkspace()
            }}
          >
            <FolderPlus />
          </Button>
        </div>
      </div>
    </SidebarGroupLabel>
  )
}
