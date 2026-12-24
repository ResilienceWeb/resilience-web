import { memo, useState } from 'react'
import { HiPlus } from 'react-icons/hi'
import { Button } from '@components/ui/button'
import useCreateTag from '@hooks/tags/useCreateTag'
import { useAppContext } from '@store/hooks'
import { NewTagDialog } from './tag-dialog'

const Header = () => {
  const [isOpen, setIsOpen] = useState(false)
  const { mutate: createTag } = useCreateTag()
  const { selectedWebId } = useAppContext()

  const handleSubmit = (data: { label: string; icon: string | null }) => {
    setIsOpen(false)
    createTag({
      ...data,
      webId: selectedWebId,
    })
  }

  return (
    <>
      <div className="mb-8 flex justify-end">
        <Button
          variant="default"
          size="default"
          onClick={() => setIsOpen(true)}
          className="gap-2"
        >
          <HiPlus className="h-5 w-5" />
          Add tag
        </Button>
      </div>
      <NewTagDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSubmit={handleSubmit}
      />
    </>
  )
}

export default memo(Header)
