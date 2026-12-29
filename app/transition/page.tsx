import type { Metadata } from 'next'
import { FEATURES } from '@helpers/features'
import { webUrl } from '@helpers/urls'
import { generateSlug } from '@helpers/utils'
import Web, {
  CENTRAL_NODE_ID,
  type NetworkEdge,
  type WebCategory,
  type WebTag,
} from '../[subdomain]/Web'
import {
  CATEGORY_COLOR_MAPPING,
  TAG_COLOR_MAPPING,
  getRegionFromCountries,
  getTransitionInitiatives,
  type TransitionInitiative,
} from './utils'

export const metadata: Metadata = {
  title: 'Transition UK',
  description:
    'A movement of communities coming together to reimagine and rebuild our world.',
  openGraph: {
    title: 'Transition UK',
  },
  alternates: {
    canonical: webUrl('transition'),
  },
}

export default async function TransitionPage() {
  const data = await getData()

  return (
    <Web
      data={{ nodes: data.nodes, edges: data.edges }}
      categories={data.categories}
      tags={data.tags}
      webId={0}
      webName="Transition UK"
      webIsPublished
      isTransitionMode
      features={data.features}
      webSlug="transition"
    />
  )
}

type TransitionTag = WebTag & { color?: string }

async function getData() {
  try {
    return transformData(await getTransitionInitiatives())
  } catch (err) {
    console.error('[RW] Transition fetch failed', err)

    // Minimal safe structure so builds never fail
    return {
      nodes: [
        {
          id: CENTRAL_NODE_ID,
          label: 'Transition UK',
          color: '#fcba03',
          group: 'central-node',
        },
      ],
      edges: [],
      categories: [],
      tags: [],
      features: [{ feature: FEATURES.showMap, enabled: true }],
    }
  }
}

function transformData(data: TransitionInitiative[]) {
  const nodes: any[] = []
  const edges: NetworkEdge[] = []
  const categories: WebCategory[] = []
  const tags: TransitionTag[] = []

  data.forEach((item) => {
    const categoryLabel = getRegionFromCountries(item.countries)
    if (categories.every((c) => c.label !== categoryLabel)) {
      categories.push({
        label: categoryLabel,
        color: CATEGORY_COLOR_MAPPING[categoryLabel]?.slice(1) ?? '000000',
      })
    }

    const itemTags: TransitionTag[] = []
    item.tags?.forEach((tagLabel) => {
      let tag = tags.find((t) => t.label === tagLabel)
      if (!tag) {
        tag = {
          id: tags.length + 1,
          label: tagLabel,
          color: TAG_COLOR_MAPPING[tagLabel],
        }
        tags.push(tag)
      }
      itemTags.push(tag)
    })

    nodes.push({
      id: item.id,
      slug: generateSlug(item.title),
      website: item.url, // or item.contact.website?
      image: item.logo,
      facebook: item.contact.facebook,
      instagram: item.contact.instagram,
      twitter: item.contact.twitter,
      category: {
        color: CATEGORY_COLOR_MAPPING[categoryLabel] ?? '#000000',
        label: categoryLabel,
      },
      location: {
        latitude: item.location.lat,
        longitude: item.location.lng,
        description: item.location.label,
      },
      tags: itemTags,
      label: item.title.replace(/&amp;/g, '&'),
      color: CATEGORY_COLOR_MAPPING[categoryLabel] ?? '#000000',
    })
  })

  const nodesGroupedByCategory = Object.groupBy(
    nodes,
    (node) => node.category.label,
  )

  // Central node
  nodes.push({
    id: CENTRAL_NODE_ID,
    label: 'Transition UK',
    color: '#fcba03',
    group: 'central-node',
  })

  // Mapping based on categories
  let categoryIndex = 1
  for (const category in nodesGroupedByCategory) {
    const categoryId = categoryIndex * 10000
    nodes.push({
      id: categoryId,
      label: category,
      color: '#c3c4c7',
      group: 'category',
    })
    categoryIndex++

    // From central node to category node
    edges.push({ from: CENTRAL_NODE_ID, to: categoryId })

    // From category node to all subitems
    nodesGroupedByCategory[category]?.forEach((item) => {
      edges.push({
        from: categoryId,
        to: item.id,
      })
    })
  }

  const structuredData = {
    nodes,
    edges,
    categories: categories.toSorted((a, b) => a.label.localeCompare(b.label)),
    tags,
    features: [
      {
        feature: FEATURES.showMap,
        enabled: true,
      },
    ],
  }

  return structuredData
}

export const revalidate = 86400
