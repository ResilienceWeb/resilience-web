'use client'

import { useState, memo } from 'react'
import { HiUserGroup } from 'react-icons/hi'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Star } from 'lucide-react'
import { withAlpha } from '@helpers/colors'
import { getWebUrl } from '@helpers/config'
import CategoryTag from '@components/category-tag'
import ListingImage from '@components/listing-image'
import { Badge } from '@components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@components/ui/tooltip'
import ImagePlaceholder from './image-placeholder'

/** What a card shows, which a related listing has too, bar its styling. */
type ItemListing = Pick<ListingNodeType, 'slug' | 'title' | 'category'> &
  Partial<
    Pick<ListingNodeType, 'label' | 'image' | 'new' | 'seekingVolunteers'>
  > & { featured?: Date | string | null }

type Props = {
  categoriesIndexes: Record<string, number>
  dataItem: ItemListing
  simplified?: boolean
  /** Loads the cover image eagerly. Only worth it above the fold. */
  priority?: boolean
}

const Item = ({
  categoriesIndexes,
  dataItem,
  simplified = false,
  priority = false,
}: Props) => {
  const { subdomain } = useParams<{ subdomain: string }>()

  // Absolute, because a web is also served at www.<host>/<web>, where a bare
  // `/${slug}` would be read as a web called `slug`.
  const listingHref = `${getWebUrl(subdomain)}/${dataItem.slug}`

  const categoryBackgroundColor = withAlpha(dataItem.category.color, 0.5)

  const categoryIndex = categoriesIndexes?.[dataItem.category.label]

  // Frozen at mount so the featured check stays pure during render
  const [now] = useState(() => Date.now())
  const isFeatured =
    dataItem.featured != null && new Date(dataItem.featured).getTime() > now

  return (
    <Link
      href={listingHref}
      className="animate-in fade-in slide-in-from-bottom motion-reduce:animate-none relative block h-fit rounded-md bg-white shadow-md transition-shadow duration-200 ease-out hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {isFeatured && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Star className="absolute fill-current top-[140px] z-100 h-[26px] w-[26px] text-yellow-200 right-1 bottom-1" />
          </TooltipTrigger>
          <TooltipContent>
            <p>Featured listing</p>
          </TooltipContent>
        </Tooltip>
      )}
      {dataItem.new && (
        <Badge variant="secondary" className="absolute top-1 right-1 z-10">
          New
        </Badge>
      )}
      <CategoryTag
        className="absolute top-1 left-1 z-10 min-w-min shadow-md"
        alpha={1}
        colorHex={dataItem.category.color}
        iconName={dataItem.category.icon}
      >
        {dataItem.category.label}
      </CategoryTag>
      {dataItem.image ? (
        <ListingImage
          alt={`${dataItem.label} cover image`}
          src={dataItem.image}
          sizes="(max-width: 768px) 90vw, 300px"
          priority={priority}
        />
      ) : (
        categoryIndex !== null &&
        categoryIndex !== undefined && (
          <ImagePlaceholder
            backgroundColor={categoryBackgroundColor}
            categoryIndex={categoryIndex}
          />
        )
      )}
      <div className="px-3 pb-3">
        <div className="mt-3 flex justify-between">
          <h2 className="mb-0 line-clamp-3 text-[15px] font-semibold text-[#454545]">
            {dataItem.label ?? dataItem.title}
          </h2>
        </div>
        {dataItem.seekingVolunteers && !simplified && (
          <div className="flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-sm text-primary">
                  Seeking volunteers <HiUserGroup className="inline" />
                </p>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  This group is seeking volunteers or members. Get in touch with
                  them if you'd like to help.
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </Link>
  )
}

export default memo(Item)
