import { memo } from 'react'
import { HiOutlineGlobeAlt } from 'react-icons/hi'
import { PiWarningCircleBold } from 'react-icons/pi'
import Link from 'next/link'
import { Star } from 'lucide-react'
import CategoryTag from '@components/category-tag'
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
import useFeatureListing from '@hooks/listings/useFeatureListing'
import type { ListingListItem } from '@hooks/listings/useListings'

const TableContent = ({
  items,
  removeItem,
}: {
  items: ListingListItem[]
  removeItem: (slug: string) => void
}) => {
  const { featureListing, unfeatureListing } = useFeatureListing()
  if (!items) return null

  return (
    <section className="w-full py-4">
      <div className="overflow-x-auto rounded-[10px] border border-solid">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead></TableHead>
              <TableHead>Info</TableHead>
              <TableHead>Featured</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => {
              const isFeatured =
                item.featured && new Date(item.featured) > new Date()

              return (
                <TableRow
                  key={index}
                  className={item.inactive ? 'opacity-60' : ''}
                >
                  <TableCell>
                    <div className="flex flex-col gap-2">
                      <span>{item.title}</span>
                      {item.sharedWith && item.sharedWith.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-800">
                          <HiOutlineGlobeAlt
                            className="h-4 w-4 shrink-0"
                            aria-hidden
                          />
                          Also on{' '}
                          {item.sharedWith
                            .map((placement) => placement.web.title)
                            .join(', ')}
                        </span>
                      )}
                      {item.inactive ? (
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant="secondary"
                            title="This listing is inactive and hidden from the public web page."
                          >
                            Inactive
                          </Badge>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {!item.image && (
                            <Badge variant="secondary">
                              <PiWarningCircleBold className="h-[18px] w-[18px]" />
                              No image
                            </Badge>
                          )}
                          {item.description?.length < 250 && (
                            <Badge variant="secondary">
                              <PiWarningCircleBold className="h-[18px] w-[18px]" />
                              <span>Short description</span>
                            </Badge>
                          )}
                          {!item.location && (
                            <Badge variant="secondary">
                              <PiWarningCircleBold className="h-[18px] w-[18px]" />
                              <span>No location</span>
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.category && item.category.color ? (
                      <CategoryTag
                        className="text-xs"
                        colorHex={item.category.color}
                        iconName={item.category.icon}
                      >
                        {item.category.label}
                      </CategoryTag>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {item.pending ? (
                      <div
                        className="group relative cursor-default"
                        title="This was submitted via the external form and needs to be reviewed. It is currently not published."
                      >
                        <span className="rounded-md bg-purple-100 px-2 py-1 text-base text-purple-800">
                          Pending
                        </span>
                      </div>
                    ) : null}
                  </TableCell>

                  <TableCell className="text-xs">
                    Created on{' '}
                    <b>
                      {Intl.DateTimeFormat('en-GB', {
                        dateStyle: 'long',
                      }).format(new Date(item.createdAt))}
                    </b>
                    <br />
                    Last updated on{' '}
                    <b>
                      {Intl.DateTimeFormat('en-GB', {
                        dateStyle: 'long',
                      }).format(new Date(item.updatedAt))}
                    </b>
                  </TableCell>

                  <TableCell>
                    <div
                      className="group relative"
                      title="Display this listing at the top of the web page for 7 days."
                    >
                      <button
                        aria-label={
                          isFeatured
                            ? `Unfeature ${item.title}`
                            : `Feature ${item.title}`
                        }
                        className="rounded-full bg-gray-100 p-2 text-xl hover:bg-gray-200"
                        onClick={() => {
                          if (isFeatured) {
                            unfeatureListing(item.id)
                          } else {
                            featureListing(item.id)
                          }
                        }}
                      >
                        {isFeatured ? (
                          <Star
                            size="1em"
                            className="fill-current text-green-500"
                          />
                        ) : (
                          <Star size="1em" />
                        )}
                      </button>
                    </div>
                  </TableCell>

                  <TableCell className="sticky right-0 w-[120px] bg-gray-100">
                    <div className="flex flex-col gap-2">
                      {item.edits?.length > 0 && (
                        <Button
                          variant="default"
                          asChild
                          size="sm"
                          className="bg-purple-600 hover:bg-purple-700"
                        >
                          <Link href={`/admin/listings/${item.slug}/edits`}>
                            View suggested edit
                          </Link>
                        </Button>
                      )}
                      <Button
                        variant="default"
                        asChild
                        size="sm"
                        className={
                          item.pending
                            ? 'bg-purple-600 hover:bg-purple-700'
                            : 'bg-blue-600 hover:bg-blue-700'
                        }
                      >
                        <Link href={`/admin/listings/${item.slug}`}>
                          {item.pending ? 'Review' : 'Edit'}
                        </Link>
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => removeItem(item.slug)}
                        size="sm"
                      >
                        Remove
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}

export default memo(TableContent)
