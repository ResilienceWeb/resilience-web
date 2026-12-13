import { FEATURES } from './features'

// Only web features that are actions a person takes belong here; ones that
// change what a web shows (the map, analytics) stay per web.
export const CAPABILITIES = {
  shareListings: FEATURES.shareListings,
} as const
export type Capability = (typeof CAPABILITIES)[keyof typeof CAPABILITIES]

export const CAPABILITY_LABELS: Record<
  Capability,
  { label: string; description: string }
> = {
  [CAPABILITIES.shareListings]: {
    label: 'Share listings across webs',
    description:
      'Add listings from webs they edit to other webs, even where those webs have sharing switched off.',
  },
}

export const isCapability = (value: unknown): value is Capability =>
  Object.values(CAPABILITIES).includes(value as Capability)
