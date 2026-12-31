'use client'

import {
  type ChangeEvent,
  Suspense,
  use,
  useEffect,
  memo,
  useState,
} from 'react'
import { HiOutlineShare } from 'react-icons/hi'
import dynamic from 'next/dynamic'
import NextLink from 'next/link'
import type { PlaceCalEvent } from '@/lib/placecal'
import { useQueryState, parseAsArrayOf, parseAsString } from 'nuqs'
import { useDebounceValue, useLocalStorage } from 'usehooks-ts'
import { trackWebEvent } from '@helpers/analytics'
import { REMOTE_URL } from '@helpers/config'
import { isFeatureEnabled, FEATURES } from '@helpers/features'
import { getIcon } from '@helpers/icons'
import {
  removeNonAlphaNumeric,
  sortStringsFunc,
  intersection,
} from '@helpers/utils'
import AlertBanner from '@components/alert-banner'
import Events from '@components/events'
import Header from '@components/header'
import { License, LicenseTransition } from '@components/license'
import MainList from '@components/main-list'
import { Button } from '@components/ui/button'
import { Spinner } from '@components/ui/spinner'
import useIsHydrated from '@hooks/application/useIsHydrated'
import useIsMobile from '@hooks/application/useIsMobile'
import useWebDescriptions from '@hooks/webs/useWebDescriptions'

const NetworkComponent = dynamic(() => import('@components/network'), {
  ssr: false,
  loading: () => <Spinner />,
})
const Drawer = dynamic(() => import('@components/drawer'), {
  ssr: false,
})
const ListingsMap = dynamic(() => import('@components/listings-map'), {
  ssr: false,
})

export const CENTRAL_NODE_ID = 999

export type NetworkEdge = {
  from: string | number
  to: string | number
  dashes?: boolean
}

export type NetworkData = {
  nodes: ListingNodeType[]
  edges: NetworkEdge[]
}

export type RelatedWeb = {
  slug: string
  title: string
  location: {
    latitude: number
    longitude: number
  }
}

export type WebCategory = { label: string; color: string; icon?: string }
export type WebTag = { id: number; label: string; icon?: string | null }

type Props = {
  data: NetworkData | null
  categories?: WebCategory[]
  tags?: WebTag[]
  // Streamed in after the rest of the page. Absent when the web has no
  // PlaceCal neighbourhood, which hides the events tab.
  events?: Promise<PlaceCalEvent[]>
  features: any
  webId: number
  webName: string
  webDescription?: string | null
  webIsPublished: boolean
  webContactEmail?: string | null
  isTransitionMode?: boolean
  webSlug: string
  relatedWebs?: RelatedWeb[]
}

function StreamedEvents({
  events,
  webSlug,
}: {
  events: Promise<PlaceCalEvent[]>
  webSlug: string
}) {
  return <Events items={use(events)} webSlug={webSlug} />
}

const Web = ({
  data,
  categories: webCategories = [],
  tags: webTags = [],
  events,
  features,
  webId,
  webName,
  webDescription = null,
  webIsPublished,
  isTransitionMode = false,
  webContactEmail,
  webSlug,
  relatedWebs = [],
}: Props) => {
  const isMobile = useIsMobile()
  // The server can't know the device or a remembered tab, so until hydration
  // CSS picks the device default: the list on narrow screens, the web on wide.
  const isTabPending = !useIsHydrated()
  const [isVolunteer, setIsVolunteer] = useState(false)
  const defaultTab = isMobile ? 'list' : 'web'

  const isGeoMappingEnabled = isFeatureEnabled(FEATURES.showMap, features)

  useEffect(() => {
    trackWebEvent(webId, 'view')
  }, [webId])

  const [categoriesParam, setCategoriesParam] = useQueryState(
    'categories',
    parseAsArrayOf(parseAsString).withDefault([]),
  )
  const [tagsParam, setTagsParam] = useQueryState(
    'tags',
    parseAsArrayOf(parseAsString).withDefault([]),
  )
  const [storedTab, setStoredTab] = useLocalStorage<string | undefined>(
    'activeTab',
    undefined,
    { initializeWithValue: false },
  )
  const [viewParam, setViewParam] = useQueryState('view', parseAsString)

  // An explicit ?view= in the URL wins (so links can open a specific tab),
  // then the tab remembered in localStorage, then the device default.
  // Map and events tabs only exist for some webs, so fall back to the
  // default if the requested tab isn't available here
  const requestedTab = viewParam ?? storedTab ?? defaultTab
  const tabs = ['web', 'list']
  if (isGeoMappingEnabled) tabs.push('map')
  if (events) tabs.push('events')
  const availableTabs = tabs
  const activeTab = availableTabs.includes(requestedTab)
    ? requestedTab
    : defaultTab

  const [searchTerm, setSearchTerm] = useState('')
  const [searchTermValue] = useDebounceValue(searchTerm, 500)
  // Until they arrive, a search matches on titles alone.
  const { descriptions } = useWebDescriptions(webSlug, Boolean(searchTermValue))
  const handleSearchTermChange = (event: ChangeEvent<HTMLInputElement>) =>
    setSearchTerm(event.target.value)
  const handleClearSearchTermValue = () => setSearchTerm('')

  const categories = (() => {
    return webCategories.map((c) => {
      const color = `#${c.color}`
      const IconComponent =
        c.icon && c.icon !== 'default' ? getIcon(c.icon)?.icon : undefined

      return {
        value: c.label,
        label: c.label,
        color,
        icon: IconComponent ? <IconComponent style={{ color }} /> : undefined,
      }
    })
  })()

  const tags = (() => {
    return webTags.map((t) => {
      const IconComponent = getIcon(t.icon)?.monochrome

      return {
        value: t.label,
        label: t.label,
        icon: IconComponent ? <IconComponent aria-hidden="true" /> : undefined,
      }
    })
  })()

  const selectedCategories = categoriesParam.map((categoryLabel) => {
    const category = categories.find((c) => c.label === categoryLabel)
    return {
      value: categoryLabel,
      label: categoryLabel,
      color: category?.color,
      icon: category?.icon,
    }
  })

  const selectedTags = tagsParam.map((tagLabel) => ({
    value: tagLabel,
    label: tagLabel,
    icon: tags.find((t) => t.label === tagLabel)?.icon,
  }))

  const [selectedId, setSelectedId] = useState<string | number | null>(null)
  // Frozen at mount, as in Item, so the featured check stays pure during render
  const [now] = useState(() => Date.now())

  const handleCategorySelection = (value: { label: string }[]) => {
    const categoryLabels = value.map((c) => c.label)
    setCategoriesParam(categoryLabels)
  }

  const handleTagSelection = (value: { value: string }[]) => {
    const tagsLabels = value.map((t) => t.value)
    setTagsParam(tagsLabels)
  }

  const handleVolunteerSwitchChange = (value: boolean) => {
    setSelectedId(null)
    setIsVolunteer(value)
  }

  const handleTabChange = (value: string) => {
    setStoredTab(value)
    setViewParam(value)
  }

  const descriptiveNodes = data
    ? data.nodes
        .filter(
          (item) =>
            item.group === 'category' ||
            item.group === 'related-web' ||
            item.group === 'central-node',
        )
        .filter(
          (item) =>
            item.id === CENTRAL_NODE_ID ||
            categoriesParam.length === 0 ||
            categoriesParam.includes(item.label),
        )
    : []

  const [filteredItems, filteredDescriptiveNodes] = ((): [
    any[],
    ListingNodeType[],
  ] => {
    if (!data) return [[], []]
    const isFeatured = (item: ListingNodeType) =>
      item.featured != null && new Date(item.featured).getTime() > now
    let results: any[] = data?.nodes
      .filter(
        (item) =>
          item.group !== 'category' &&
          item.group !== 'central-node' &&
          item.group !== 'related-web',
      )
      .toSorted(sortStringsFunc)
      .toSorted((a, b) => {
        // Sort by featured first (if date is in the future), then new, then regular
        const aFeatured = isFeatured(a)
        const bFeatured = isFeatured(b)
        if (aFeatured && !bFeatured) return -1
        if (!aFeatured && bFeatured) return 1
        if (a.new && !b.new) return -1
        if (!a.new && b.new) return 1
        return 0
      })

    if (isVolunteer) {
      results = results.filter((item) => item.seekingVolunteers)
    }

    if (categoriesParam.length > 0) {
      results = results.filter((item) =>
        categoriesParam.includes(item.category.label),
      )
    }

    if (tagsParam.length > 0) {
      results = results.filter((item) => {
        const itemTags = item.tags.map((c: { label: string }) => c.label)
        return intersection([tagsParam, itemTags]).length > 0
      })
    }

    if (searchTermValue) {
      results = results.filter(
        (item) =>
          removeNonAlphaNumeric(item.label)
            .toLowerCase()
            .includes(searchTermValue.toLowerCase()) ||
          removeNonAlphaNumeric(
            item.description ?? descriptions?.[item.slug] ?? '',
          )
            .toLowerCase()
            .includes(searchTermValue.toLowerCase()),
      )
    }

    const visibleCategories = new Set(
      results.map((item) => item.category.label),
    )
    const filteredDescriptiveNodes =
      results.length === 0
        ? []
        : descriptiveNodes.filter(
            (descriptiveNode) =>
              descriptiveNode.group === 'central-node' ||
              descriptiveNode.group === 'related-web' ||
              visibleCategories.has(descriptiveNode.label),
          )

    return [results, filteredDescriptiveNodes]
  })()

  const filteredNetworkData = {
    edges: data?.edges ?? [],
    nodes: [...filteredItems, ...filteredDescriptiveNodes],
  }

  const totalListingsCount =
    data?.nodes.filter(
      (item) =>
        item.group !== 'category' &&
        item.group !== 'central-node' &&
        item.group !== 'related-web',
    ).length ?? 0

  const isWebEmpty = filteredItems.length === 0

  const headerProps = {
    categories,
    selectedCategories,
    tags,
    selectedTags,
    handleCategorySelection,
    handleClearSearchTermValue,
    handleSearchTermChange,
    handleTagSelection,
    hasEvents: Boolean(events),
    isGeoMappingEnabled,
    isWebMode: false,
    isTransitionMode,
    searchTerm,
    selectedWebName: webName,
    selectedWebSlug: webSlug,
    onTabChange: handleTabChange,
  }

  return (
    <>
      <div className="hidden md:block">
        <Drawer
          categories={categories}
          selectedCategories={selectedCategories}
          tags={tags}
          selectedTags={selectedTags}
          handleCategorySelection={handleCategorySelection}
          handleTagSelection={handleTagSelection}
          handleClearSearchTermValue={handleClearSearchTermValue}
          handleSearchTermChange={handleSearchTermChange}
          handleVolunteerSwitchChange={handleVolunteerSwitchChange}
          isVolunteer={isVolunteer}
          searchTerm={searchTerm}
          webDescription={webDescription}
          webContactEmail={webContactEmail}
          webSlug={webSlug}
          isTransitionMode={isTransitionMode}
        />
      </div>
      <div
        className={`relative flex flex-col md:ml-75 ${
          isTabPending
            ? 'min-h-screen md:h-screen'
            : activeTab === 'web' || activeTab === 'map'
              ? 'h-screen'
              : 'min-h-screen'
        }`}
      >
        {webIsPublished === false && (
          <AlertBanner
            content="Note: this web is currently work in progress and not fully published yet."
            type="info"
            colorScheme="rw"
          />
        )}
        {isTabPending ? (
          <>
            <div className="md:hidden">
              <Header {...headerProps} isMobile activeTab="list" />
            </div>
            <div className="hidden md:block">
              <Header {...headerProps} isMobile={false} activeTab="web" />
            </div>
          </>
        ) : (
          <Header {...headerProps} isMobile={isMobile} activeTab={activeTab} />
        )}

        {(isTabPending || activeTab === 'web') && (
          <div className={isTabPending ? 'hidden md:contents' : 'contents'}>
            {isWebEmpty ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
                <div className="bg-primary/10 text-primary flex h-16 w-16 items-center justify-center rounded-full">
                  <HiOutlineShare className="h-8 w-8" />
                </div>
                {totalListingsCount === 0 ? (
                  <>
                    <h2 className="text-xl font-semibold">
                      This web doesn't have any listings yet
                    </h2>
                    <p className="text-muted-foreground max-w-105 text-balance">
                      Once listings are added they'll appear here as an
                      interconnected web. Know a group that belongs here?
                      Propose it and help {webName} Resilience Web grow.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="text-xl font-semibold">
                      No listings to show
                    </h2>
                    <p className="text-muted-foreground max-w-105">
                      No listings match your current filters or search. Try
                      clearing them, or propose a listing to the maintainers.
                    </p>
                  </>
                )}
                <NextLink href={`${REMOTE_URL}/new-listing/${webSlug}`}>
                  <Button
                    variant="default"
                    className="bg-primary hover:bg-primary-hover"
                  >
                    Propose new listing
                  </Button>
                </NextLink>
              </div>
            ) : (
              <NetworkComponent
                data={filteredNetworkData}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                webId={webId}
                webSlug={webSlug}
              />
            )}
          </div>
        )}

        {(isTabPending || activeTab === 'list') && (
          <div className={isTabPending ? 'contents md:hidden' : 'contents'}>
            <MainList
              filteredItems={filteredItems}
              webSlug={webSlug}
              categories={webCategories}
              // Hidden on wide screens until hydration, where eager images
              // would be fetched for nothing.
              eagerImages={!isTabPending}
            />
          </div>
        )}
        {activeTab === 'map' && (
          <ListingsMap
            webSlug={webSlug}
            items={filteredItems}
            relatedWebs={relatedWebs}
            categories={webCategories}
          />
        )}
        {activeTab === 'events' && events && (
          <Suspense fallback={<Spinner />}>
            <StreamedEvents events={events} webSlug={webSlug} />
          </Suspense>
        )}

        {isTransitionMode && <LicenseTransition />}
        {!isTransitionMode && activeTab !== 'events' && <License />}
      </div>
    </>
  )
}

export default memo(Web)
