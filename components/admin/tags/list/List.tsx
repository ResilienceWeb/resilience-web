import { memo, useState } from 'react'
import { isPickableTag, isSharedTag } from '@helpers/tags'
import DeleteConfirmationDialog from '@components/admin/delete-confirmation-dialog'
import TagIcon from '@components/tag-icon'
import { Badge } from '@components/ui/badge'
import { Button } from '@components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@components/ui/table'
import useListings from '@hooks/listings/useListings'
import useAddTagToListings from '@hooks/tags/useAddTagToListings'
import useDeleteTag from '@hooks/tags/useDeleteTag'
import useRemoveTagFromWeb from '@hooks/tags/useRemoveTagFromWeb'
import useUpdateTag from '@hooks/tags/useUpdateTag'
import { UpdateTagDialog } from '../header/tag-dialog'
import AddTagToListingsDialog from './add-to-listings-dialog'

const columns = [
  {
    Header: 'Tag label',
    accessor: 'label',
  },
  {
    Header: 'Number of listings',
    accessor: 'listings',
  },
]

const List = ({ tags }: { tags?: TagWithListings[] }) => {
  const [isUpdateTagDialogOpen, setIsUpdateTagDialogOpen] = useState(false)
  const [isAddToListingsDialogOpen, setIsAddToListingsDialogOpen] =
    useState(false)
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false)

  const { listings } = useListings()
  const { mutate: updateTag } = useUpdateTag()
  const { mutate: deleteTag } = useDeleteTag()
  const { mutate: addTagToListings } = useAddTagToListings()
  const { mutate: removeTagFromWeb } = useRemoveTagFromWeb()

  const [selectedTagId, setSelectedTagId] = useState<number | null>(null)
  const selectedTag = tags?.find((tag) => tag.id === selectedTagId)

  const handleOpenUpdateTagDialog = (tagId: number) => {
    setSelectedTagId(tagId)
    setIsUpdateTagDialogOpen(true)
  }

  const handleSubmit = (data: { label: string; icon: string | null }) => {
    setIsUpdateTagDialogOpen(false)
    if (selectedTagId === null) return
    updateTag({
      ...data,
      id: selectedTagId,
    })
  }

  const handleDelete = () => {
    setIsUpdateTagDialogOpen(false)
    if (selectedTagId === null) return
    deleteTag({ id: selectedTagId })
  }

  const handleOpenRemoveDialog = (tagId: number) => {
    setSelectedTagId(tagId)
    setIsRemoveDialogOpen(true)
  }

  const handleRemoveFromWeb = () => {
    setIsRemoveDialogOpen(false)
    if (selectedTagId === null) return
    removeTagFromWeb({ tagId: selectedTagId })
  }

  const handleOpenAddTagToListingsDialog = (tagId: number) => {
    setSelectedTagId(tagId)
    setIsAddToListingsDialogOpen(true)
  }

  const handleAddTagToListingsSubmit = (
    addedListingIds: number[],
    removedListingIds: number[],
  ) => {
    setIsAddToListingsDialogOpen(false)
    if (selectedTagId === null) return
    addTagToListings({
      tagId: selectedTagId,
      addedListingIds,
      removedListingIds,
    })
  }

  if (!tags) {
    return null
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              {columns.map((column, index) => (
                <TableHead key={index} className="whitespace-nowrap">
                  {column.Header}
                </TableHead>
              ))}
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags.map((row) => (
              <TableRow key={row.id}>
                {columns.map((column, index) => {
                  if (column.accessor === 'listings') {
                    return (
                      <TableCell key={index}>
                        <span className="font-bold">
                          {row._count?.listings ?? 0}
                        </span>
                        {isPickableTag(row) && (
                          <Button
                            onClick={() =>
                              handleOpenAddTagToListingsDialog(row.id)
                            }
                            variant="outline"
                            size="sm"
                            className="ml-2"
                          >
                            Add tag to listings
                          </Button>
                        )}
                      </TableCell>
                    )
                  }

                  return (
                    <TableCell key={index} className="max-w-[100px]">
                      <span className="flex items-center">
                        <TagIcon name={row.icon} className="mr-2 h-5 w-5" />
                        {row.label}
                        {isSharedTag(row) && (
                          <Badge variant="secondary" className="ml-2">
                            Shared
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                  )
                })}
                <TableCell className="max-w-[80px] text-right">
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="outline"
                      onClick={() => handleOpenUpdateTagDialog(row.id)}
                      size="sm"
                      disabled={isSharedTag(row)}
                      title={
                        isSharedTag(row)
                          ? 'Shared tags are the same in every web, so they cannot be edited'
                          : undefined
                      }
                    >
                      Edit
                    </Button>
                    {isSharedTag(row) && (
                      <Button
                        variant="outline"
                        onClick={() => handleOpenRemoveDialog(row.id)}
                        size="sm"
                        className="whitespace-normal"
                      >
                        Remove from this web
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <UpdateTagDialog
        tag={selectedTag}
        isOpen={isUpdateTagDialogOpen}
        onClose={() => setIsUpdateTagDialogOpen(false)}
        onDelete={handleDelete}
        onSubmit={handleSubmit}
      />
      <DeleteConfirmationDialog
        isOpen={isRemoveDialogOpen}
        onClose={() => setIsRemoveDialogOpen(false)}
        handleRemove={handleRemoveFromWeb}
        titleLabel={`Remove "${selectedTag?.label}"`}
        description="This removes the shared tag from this web and takes it off every listing in it. Other webs keep it, and you can add it again later."
        buttonLabel="Remove from this web"
      />
      {selectedTag && listings && isAddToListingsDialogOpen && (
        <AddTagToListingsDialog
          tag={selectedTag}
          listings={listings}
          onClose={() => setIsAddToListingsDialogOpen(false)}
          onSubmit={handleAddTagToListingsSubmit}
        />
      )}
    </>
  )
}

export default memo(List)
