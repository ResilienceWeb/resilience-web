import { type ChangeEvent, useState, memo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryState, parseAsArrayOf, parseAsString } from 'nuqs'
import { getWebUrl, REMOTE_HOSTNAME } from '@helpers/config'
import { removeNonAlphaNumeric } from '@helpers/utils'
import DeleteConfirmationDialog from '@components/admin/delete-confirmation-dialog'
import { Button } from '@components/ui/button'
import type { MultiSelectOption } from '@components/ui/multi-select'
import type { ListingListItem } from '@hooks/listings/useListings'
import { useAppContext } from '@store/hooks'
import { advanceTour } from '../../../app/admin/tour'
import Table from './table/Table'
import TableActions from './table/TableActions'

interface EditableListProps {
  deleteListing: (listing: { slug: string; webId: number | undefined }) => void
  items?: ListingListItem[] | null
}

const EditableList = ({ deleteListing, items }: EditableListProps) => {
  const router = useRouter()
  const { selectedWebId, selectedWebSlug } = useAppContext()
  const [searchTerm, setSearchTerm] = useState('')
  const [categoriesParam, setCategoriesParam] = useQueryState(
    'categories',
    parseAsArrayOf(parseAsString).withDefault([]),
  )
  const [itemToDelete, setItemToDelete] = useState<ListingListItem | null>(null)

  const filteredItems = (() => {
    if (!items) return []

    let results = items.filter((item) =>
      removeNonAlphaNumeric(item.title)
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()),
    )

    if (categoriesParam.length > 0) {
      results = results.filter((item) =>
        categoriesParam.includes(item.category.label),
      )
    }

    return results
      .toSorted((a, b) => a.title.localeCompare(b.title))
      .toSorted((a, b) => Number(b.pending) - Number(a.pending))
      .toSorted((a, b) => b.edits.length - a.edits.length)
  })()

  const goToCreateListing = () => {
    advanceTour()
    router.push('/admin/new-listing')
  }

  const openRemoveDialog = (slug: string) => {
    setItemToDelete(items?.find((item) => item.slug === slug) ?? null)
  }
  const closeRemoveDialog = () => {
    setItemToDelete(null)
  }

  const handleRemove = () => {
    if (!itemToDelete) return
    deleteListing({
      slug: itemToDelete.slug,
      webId: selectedWebId,
    })
    closeRemoveDialog()
  }

  const isShared = (itemToDelete?.sharedWith?.length ?? 0) > 0
  const otherWebTitles = (itemToDelete?.sharedWith ?? []).map(
    ({ web }) => web.title,
  )
  const dialogTitle = isShared
    ? `Remove from ${selectedWebSlug}`
    : 'Delete listing'
  const dialogDescription = isShared
    ? `Remove this listing from the ${selectedWebSlug} web? It will stay listed in ${otherWebTitles.join(', ')}.`
    : "Are you sure you want to delete this listing? It can't be recovered once deleted."
  const dialogButtonLabel = isShared ? 'Yes, remove' : 'Yes, delete'

  const handleSearchTermChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(event.target.value)
  }

  const handleSelectedCategoriesChange = (value: MultiSelectOption[]) => {
    setCategoriesParam(value.map((c) => c.label))
  }

  if (!filteredItems) {
    return null
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Listings</h1>
          {selectedWebSlug && (
            <p className="mt-4 max-w-[500px] text-sm text-gray-600">
              This web is publicly accessible at{' '}
              <a
                href={getWebUrl(selectedWebSlug)}
                target="_blank"
                className="font-semibold hover:underline"
                rel="noopener noreferrer"
              >
                {`${selectedWebSlug}.${REMOTE_HOSTNAME}`}
              </a>
            </p>
          )}
        </div>

        <Button variant="secondary" size="sm" asChild>
          <Link href="/admin/listing-edits">View Suggested Edits</Link>
        </Button>
      </div>

      <TableActions
        searchTerm={searchTerm}
        handleSearchTermChange={handleSearchTermChange}
        goToCreateListing={goToCreateListing}
        handleSelectedCategoriesChange={handleSelectedCategoriesChange}
        selectedCategoryLabels={categoriesParam}
      />
      {filteredItems.length > 0 ? (
        <Table items={filteredItems} removeItem={openRemoveDialog} />
      ) : (
        <div className="my-12 flex justify-center">
          <p className="font-semibold">
            No listings yet. Why not{' '}
            <Link
              href="/admin/new-listing"
              className="text-green-800 hover:underline"
            >
              start adding
            </Link>
            .
          </p>
        </div>
      )}
      <DeleteConfirmationDialog
        isOpen={Boolean(itemToDelete)}
        onClose={closeRemoveDialog}
        handleRemove={handleRemove}
        titleLabel={dialogTitle}
        description={dialogDescription}
        buttonLabel={dialogButtonLabel}
      />
    </>
  )
}

export default memo(EditableList)
