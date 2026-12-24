import { unstable_cache } from 'next/cache'

const INITIATIVES_URL =
  'https://maps.transitionnetwork.org/wp-json/cds/v1/initiatives?per_page=10000'

const UK_REGION_COLORS = {
  'England: The North': '#cb6ce6',
  'England: Midlands': '#c6079c',
  'England: South West': '#d0d07b',
  'Wales & Borders': '#ff5757',
  Scotland: '#005EB8',
  'England: London & SE': '#2cb868',
  'United Kingdom': '#737373',
}

const WORLD_REGION_COLORS = {
  Europe: '#f28c28',
  'North America': '#8c564b',
  'Latin America': '#17becf',
  Africa: '#6b8e23',
  Asia: '#004d40',
  Oceania: '#3d348b',
  'Rest of the world': '#a3a3a3',
}

export const CATEGORY_COLOR_MAPPING: Record<string, string> = {
  ...UK_REGION_COLORS,
  ...WORLD_REGION_COLORS,
}

// Country names as the Transition Network API spells them.
const COUNTRY_WORLD_REGION: Record<string, keyof typeof WORLD_REGION_COLORS> = {
  Austria: 'Europe',
  Belgium: 'Europe',
  Croatia: 'Europe',
  Denmark: 'Europe',
  Estonia: 'Europe',
  Finland: 'Europe',
  France: 'Europe',
  Germany: 'Europe',
  Greece: 'Europe',
  Hungary: 'Europe',
  Ireland: 'Europe',
  Italy: 'Europe',
  Latvia: 'Europe',
  Luxembourg: 'Europe',
  Macedonia: 'Europe',
  Netherlands: 'Europe',
  Norway: 'Europe',
  Poland: 'Europe',
  Portugal: 'Europe',
  Romania: 'Europe',
  'Serbia And Montenegro': 'Europe',
  Slovakia: 'Europe',
  Slovenia: 'Europe',
  Spain: 'Europe',
  Sweden: 'Europe',
  Switzerland: 'Europe',
  Turkey: 'Europe',
  Canada: 'North America',
  'United States': 'North America',
  Argentina: 'Latin America',
  Brazil: 'Latin America',
  Chile: 'Latin America',
  Colombia: 'Latin America',
  Mexico: 'Latin America',
  Paraguay: 'Latin America',
  Kenya: 'Africa',
  Mauritius: 'Africa',
  'South Africa': 'Africa',
  'Tanzania, United Republic of': 'Africa',
  Uganda: 'Africa',
  Bangladesh: 'Asia',
  'Hong Kong': 'Asia',
  India: 'Asia',
  Indonesia: 'Asia',
  Japan: 'Asia',
  Malaysia: 'Asia',
  Philippines: 'Asia',
  Taiwan: 'Asia',
  Thailand: 'Asia',
  Australia: 'Oceania',
  'New Zealand': 'Oceania',
}

// The API's `countries` field is a pipe-separated list. UK entries usually
// carry 'United Kingdom' alongside the actual region, and occasionally a stray
// country (e.g. 'Anguilla') or several regions. A UK region wins, so UK groups
// keep the detail the web was built around; everything else is grouped by
// world region, since one category per country would be ~60 categories.
export function getRegionFromCountries(countries: string): string {
  const entries = countries
    .replace(/&amp;/g, '&')
    .split('|')
    .map((entry) => entry.trim())

  const ukRegion = entries.find(
    (entry) => entry !== 'United Kingdom' && entry in UK_REGION_COLORS,
  )
  if (ukRegion) return ukRegion
  if (entries.includes('United Kingdom')) return 'United Kingdom'

  const worldRegion = entries
    .map((entry) => COUNTRY_WORLD_REGION[entry])
    .find(Boolean)

  return worldRegion ?? 'Rest of the world'
}

export const TAG_COLOR_MAPPING: Record<string, string> = {
  'Transition Group': '#737373',
  'Community Growing': '#2cb868',
  'Other food projects': '#ff5757',
  Nature: '#09622f',
  'Community hub or activities': '#d0d07b',
  'Festivals, fairs or events': '#005EB8',
  'Art / creativity': '#c6079c',
  'Community visioning / imagination work': '#cb6ce6',
  'Building local networks': '#ff5757',
  'Local economy or new economy projects': '#2cb868',
  'Wellbeing or Inner Transition': '#c77dbd',
  'Social Justice / Just Transition activities': '#fc0f03',
  'Youth or education projects': '#02b3c7',
  'Share, Repair or reuse': '#4d23cc',
  'Communications and dissemination': '#f28c28',
  Energy: '#c7c702',
  Transport: '#968a95',
  Other: '#ebe6ea',
}

export type TransitionInitiative = {
  id: number
  title: string
  url: string
  logo: string
  countries: string
  description: string
  location: { lat: number | null; lng: number | null; label: string }
  contact: { facebook: string; instagram: string; twitter: string }
  tags: string[]
}

/** As the API sends it: any of the nested fields can be missing. */
type RawInitiative = Omit<
  TransitionInitiative,
  'location' | 'contact' | 'tags'
> & {
  location?: Partial<TransitionInitiative['location']>
  contact?: Partial<TransitionInitiative['contact']>
  tags?: string[]
}

// The raw international response is ~1.7MB, which Next stores base64-encoded
// and so overflows the 2MB data cache limit (it throws in dev, and in
// production every listing page would refetch it). Caching only the fields we
// use keeps it well under.
export const getTransitionInitiatives = unstable_cache(
  async (): Promise<TransitionInitiative[]> => {
    const response = await fetch(INITIATIVES_URL, { cache: 'no-store' })
    if (!response.ok) throw new Error(`Upstream responded ${response.status}`)
    const { body } = await response.json()

    return body.map((item: RawInitiative) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      logo: item.logo,
      countries: item.countries,
      description: item.description,
      location: {
        lat: item.location?.lat ?? null,
        lng: item.location?.lng ?? null,
        label: item.location?.label ?? '',
      },
      contact: {
        facebook: item.contact?.facebook,
        instagram: item.contact?.instagram,
        twitter: item.contact?.twitter,
      },
      tags: item.tags ?? [],
    }))
  },
  ['transition-initiatives'],
  { revalidate: 86400, tags: ['transition-data'] },
)
