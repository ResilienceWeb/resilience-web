'use client'

import { memo, useEffect } from 'react'
import { FiEdit, FiMapPin } from 'react-icons/fi'
import {
  HiArrowLeft,
  HiUserGroup,
  HiExternalLink,
  HiOutlineMail,
} from 'react-icons/hi'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { actionTypes, actionIconStyles } from '@helpers/actions'
import { trackListingEvent } from '@helpers/analytics'
import { getWebUrl, REMOTE_URL } from '@helpers/config'
import { socialMediaPlatforms, socialIconStyles } from '@helpers/socials'
import { sanitizeLink } from '@helpers/utils'
import AlsoOnWebs from '@components/also-on-webs'
import CategoryTag from '@components/category-tag'
import { MagicBackButton } from '@components/magic-back-button/MagicBackButton'
import Item from '@components/main-list/item'
import ReportListingLink from '@components/report-listing'
import RichText from '@components/rich-text'
import ShareButton from '@components/share-button'
import TagChip from '@components/tag-chip'
import { Button } from '@components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@components/ui/tooltip'

const ListingMap = dynamic(() => import('@components/listing-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-75 items-center justify-center rounded-2xl bg-linear-to-br from-gray-50 to-gray-100">
      <div className="flex items-center gap-2 text-gray-400">
        <FiMapPin className="h-5 w-5 animate-pulse" />
        <span>Loading map…</span>
      </div>
    </div>
  ),
})

interface ListingWeb {
  id?: number
  slug?: string
  title?: string
  categories?: { label: string }[]
}

export interface ListingProps {
  listing: Listing & { web?: ListingWeb }
  categories?: { label: string }[]
}

/** `categories` is every category in this listing's web, label-sorted. */
function Listing({ listing, categories }: ListingProps) {
  useEffect(() => {
    if (listing.web?.id) {
      trackListingEvent(listing.id, listing.web.id, 'view')
    }
  }, [listing.id, listing.web?.id])

  const websiteSanitized = sanitizeLink(listing.website)
  const editUrl = `${REMOTE_URL}/edit/${listing.web?.slug}/${listing.slug}`

  const categoriesIndexesObj: Record<string, number> = {}
  categories?.map((c, i) => (categoriesIndexesObj[c.label] = i))
  const categoriesIndexes = categoriesIndexesObj

  const listingWebsite = (() => {
    if (!listing?.website) {
      return null
    }

    if (listing.website.includes('http')) {
      return listing.website
    }

    return `//${listing.website}`
  })()

  return (
    <div className="w-full max-w-3xl mx-auto px-0 lg:px-8 pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <MagicBackButton className="group inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition-[color,gap] hover:text-gray-900 hover:gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 transition-colors group-hover:bg-gray-200">
            <HiArrowLeft className="h-4 w-4" />
          </span>
          Back to {listing.web?.title} Resilience Web
        </MagicBackButton>

        {listing.web?.slug && (
          <div className="flex grow items-center justify-between gap-4 sm:grow-0">
            <ReportListingLink
              webSlug={listing.web.slug}
              listingSlug={listing.slug}
              listingTitle={listing.title}
              editUrl={editUrl}
            />
            <Link href={editUrl}>
              <Button variant="purple">
                <FiEdit className="h-5 w-5" />
                Edit listing
              </Button>
            </Link>
          </div>
        )}
      </div>

      {listing.image && (
        <div className="group relative mb-6 h-60 w-full overflow-hidden rounded-2xl bg-linear-to-br from-gray-100 to-gray-200 md:h-100">
          <Image
            src={listing.image}
            alt={`Image for ${listing.title}`}
            sizes="(max-width: 768px) 100vw, 768px"
            fill
            priority
            className="object-contain"
          />
        </div>
      )}

      <div className="relative rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100 md:p-8">
        <div className="mb-6 border-b border-gray-100 pb-6 md:mb-8 md:pb-8">
          <div className="md:flex md:items-start md:justify-between md:gap-4">
            <h1
              data-testid="Title"
              className="text-2xl font-bold tracking-tight text-gray-900 md:text-4xl"
            >
              {listing.title}
            </h1>

            <div className="hidden shrink-0 items-center gap-2 md:flex">
              {typeof window !== 'undefined' && (
                <ShareButton
                  url={window.location.href}
                  title="Resilience Web"
                  description="Check out this listing on Resilience Web, a place-based visualisation of environmental and social justice groups making the world a better place."
                />
              )}

              {listing.socials &&
                listing.socials.map((social, index) => {
                  const config = socialIconStyles[social.platform.toLowerCase()]
                  const platform = socialMediaPlatforms.find(
                    (p) => p.id === social.platform.toLowerCase(),
                  )
                  const Icon = platform?.icon

                  if (!Icon || !config) {
                    return null
                  }

                  return (
                    <a
                      key={`social-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={platform.label}
                      className={`group inline-flex h-10 w-10 items-center justify-center rounded-full ${config.bgClass} ${config.textClass} ring-1 ${config.ringClass} transition-[color,background-color,box-shadow] hover:shadow-md ${config.hoverBgClass} ${config.hoverTextClass} ${config.hoverRingClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </a>
                  )
                })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-4 md:gap-3">
            {listing.web?.slug ? (
              <Link
                href={`${getWebUrl(listing.web.slug)}?categories=${encodeURIComponent(listing.category.label).replace(/%20/g, '+')}`}
              >
                <CategoryTag
                  colorHex={listing.category.color}
                  iconName={listing.category.icon}
                  className="hover:opacity-90"
                >
                  {listing.category.label}
                </CategoryTag>
              </Link>
            ) : (
              <CategoryTag
                colorHex={listing.category.color}
                iconName={listing.category.icon}
              >
                {listing.category.label}
              </CategoryTag>
            )}

            {listing.website && (
              <a
                href={listingWebsite ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-transparent bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 transition-colors hover:bg-gray-200 md:gap-1.5 md:px-3"
              >
                <HiExternalLink className="h-3 w-3 md:h-3.5 md:w-3.5" />
                <span className="max-w-45 truncate md:max-w-70">
                  {websiteSanitized}
                </span>
              </a>
            )}

            {listing.email && (
              <a
                href={`mailto:${listing.email}`}
                className="inline-flex items-center gap-1 rounded-full border border-transparent bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 transition-colors hover:bg-gray-200 md:gap-1.5 md:px-3"
              >
                <HiOutlineMail className="h-3 w-3 md:h-3.5 md:w-3.5" />
                <span className="max-w-45 truncate md:max-w-70">
                  {listing.email}
                </span>
              </a>
            )}

            {listing.seekingVolunteers && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex cursor-help items-center gap-1 rounded-full border border-transparent bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 md:gap-1.5 md:px-3">
                    <HiUserGroup className="h-3 w-3 md:h-3.5 md:w-3.5" />
                    Seeking volunteers
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-50">
                  <p className="text-center text-sm">
                    This group is seeking volunteers or members. Get in touch
                    with them if you'd like to help.
                  </p>
                </TooltipContent>
              </Tooltip>
            )}

            {/* Mobile only: Social icons inline with badges */}
            <div className="flex flex-wrap items-center gap-1.5 md:hidden">
              {typeof window !== 'undefined' && (
                <ShareButton
                  url={window.location.href}
                  title="Resilience Web"
                  description="Check out this listing on Resilience Web, a place-based visualisation of environmental and social justice groups making the world a better place."
                />
              )}

              {listing.socials &&
                listing.socials.map((social, index) => {
                  const config = socialIconStyles[social.platform.toLowerCase()]
                  const platform = socialMediaPlatforms.find(
                    (p) => p.id === social.platform.toLowerCase(),
                  )
                  const Icon = platform?.icon

                  if (!Icon || !config) {
                    return null
                  }

                  return (
                    <a
                      key={`social-mobile-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={platform.label}
                      className={`group inline-flex h-11 w-11 items-center justify-center rounded-full ${config.bgClass} ${config.textClass} ring-1 ${config.ringClass} transition-[color,background-color,box-shadow] ${config.hoverBgClass} ${config.hoverTextClass} ${config.hoverRingClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </a>
                  )
                })}
            </div>
          </div>

          <AlsoOnWebs webs={listing.alsoListedIn} className="mt-4" />
        </div>

        <div className="prose prose-sm md:prose-base">
          <RichText html={listing.description} />
        </div>

        {listing.actions && listing.actions.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
              Get Involved
            </h3>
            <div className="flex flex-wrap gap-3">
              {listing.actions.map((action, index) => {
                const config = actionIconStyles[action.type.toLowerCase()]
                const actionConfig = actionTypes.find(
                  (a) => a.id === action.type.toLowerCase(),
                )

                if (!actionConfig || !config) {
                  return null
                }

                const Icon = actionConfig.icon

                return (
                  <a
                    key={`action-${index}`}
                    href={action.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      listing.web?.id &&
                      trackListingEvent(
                        listing.id,
                        listing.web.id,
                        `action_${action.type.toLowerCase()}`,
                      )
                    }
                    className={`group inline-flex items-center gap-2 rounded-full px-4 py-2 font-medium transition-[color,background-color,box-shadow] ${config.bgClass} ${config.textClass} ring-1 ${config.ringClass} ${config.hoverBgClass} ${config.hoverTextClass} ${config.hoverRingClass}`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-sm">{actionConfig.label}</span>
                  </a>
                )
              })}
            </div>
          </div>
        )}

        {listing.location?.latitude &&
          listing.location?.longitude &&
          listing.location?.description && (
            <div className="mt-8">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
                Location
              </h3>
              <div className="overflow-hidden rounded-2xl bg-linear-to-br from-gray-50 to-white ring-1 ring-gray-100">
                <div className="flex flex-col gap-3 border-b border-gray-100 bg-white px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <p className="min-w-0 font-semibold text-gray-900">
                    {listing.location.description}
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${listing.location.latitude},${listing.location.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium whitespace-nowrap text-emerald-700 ring-1 ring-emerald-100 transition-colors hover:bg-emerald-100"
                  >
                    Get directions
                  </a>
                </div>
                <div className="h-75">
                  <ListingMap
                    latitude={listing.location.latitude}
                    longitude={listing.location.longitude}
                    locationDescription={listing.location.description}
                    hideDescription
                    rounded={false}
                  />
                </div>
              </div>
            </div>
          )}

        {listing.relations && listing.relations.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
              Related Listings
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listing.relations.map((relatedListing) => (
                <Item
                  categoriesIndexes={categoriesIndexes}
                  dataItem={relatedListing}
                  key={relatedListing.id}
                  simplified
                />
              ))}
            </div>
          </div>
        )}

        {listing.tags && listing.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {listing.tags.map((tag) => {
              const urlEncodedTag = encodeURIComponent(tag.label).replace(
                /%20/g,
                '+',
              )
              const badge = <TagChip tag={tag} />
              return listing.web?.slug ? (
                <Link
                  key={tag.id}
                  href={`${getWebUrl(listing.web.slug)}?tags=${urlEncodedTag}`}
                  className="flex"
                >
                  {badge}
                </Link>
              ) : (
                <span key={tag.id} className="flex">
                  {badge}
                </span>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-8">
        <MagicBackButton className="group inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition-[color,gap] hover:text-gray-900 hover:gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 transition-colors group-hover:bg-gray-200">
            <HiArrowLeft className="h-4 w-4" />
          </span>
          Back to {listing.web?.title} Resilience Web
        </MagicBackButton>
      </div>
    </div>
  )
}

export default memo(Listing)
