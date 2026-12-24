'use client'

import { useState } from 'react'
import type { Web } from '@prisma-client'
import { toast } from 'sonner'
import { FEATURES } from '@helpers/features'
import { Switch } from '@components/ui/switch'
import useUpdateWebFeature from '@hooks/webs/useUpdateWebFeature'

type Feature = {
  id: number
  feature: string
  enabled: boolean
}

type WebFeaturesProps = {
  web: Pick<Web, 'id' | 'slug'> & {
    features: Feature[]
  }
}

export default function WebFeatures({ web }: WebFeaturesProps) {
  const [features, setFeatures] = useState<Feature[]>(web?.features ?? [])
  const { updateWebFeature, isPending } = useUpdateWebFeature()

  const handleFeatureToggle = (featureKey: string, enabled: boolean) => {
    try {
      setFeatures((prevFeatures) =>
        prevFeatures.some((f) => f.feature === featureKey)
          ? prevFeatures.map((f) =>
              f.feature === featureKey ? { ...f, enabled } : f,
            )
          : [...prevFeatures, { id: -1, feature: featureKey, enabled }],
      )

      updateWebFeature({
        feature: featureKey,
        enabled: enabled,
        slug: web.slug,
        webId: web.id,
      })

      toast.success('Feature updated successfully')
    } catch (error) {
      console.error('Failed to update feature:', error)
      toast.error("Couldn't update this setting", {
        description: "We've left it unchanged. Please try again.",
      })
      // Revert on error
      setFeatures(web.features)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        <h3 className="text-lg font-semibold">Features</h3>
        <p className="text-sm text-muted-foreground">
          Enable or disable features for this web
        </p>
      </div>
      <div className="rounded-md border">
        {Object.entries(FEATURES).map(([_key, featureKey]) => {
          const feature = features?.find((f) => f.feature === featureKey)
          return (
            <div
              key={featureKey}
              className="flex items-center justify-between p-4 border-b last:border-b-0"
            >
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium leading-none">
                  {getFeatureLabel(featureKey)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {getFeatureDescription(featureKey)}
                </p>
              </div>
              <Switch
                checked={feature?.enabled ?? false}
                onCheckedChange={(checked) =>
                  handleFeatureToggle(featureKey, checked)
                }
                disabled={isPending}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function getFeatureLabel(feature: string): string {
  const labels: Record<string, string> = {
    [FEATURES.showMap]: 'Show map',
    [FEATURES.showAnalytics]: 'Show analytics',
    [FEATURES.shareListings]: 'Share listings across webs',
  }

  return labels[feature] || feature
}

function getFeatureDescription(feature: string): string {
  const descriptions: Record<string, string> = {
    [FEATURES.showMap]: 'Display the interactive map on the web',
    [FEATURES.showAnalytics]:
      'Display listing and web analytics in the admin dashboard',
    [FEATURES.shareListings]:
      "Let this web's editors place its listings into other webs",
  }

  return descriptions[feature] || 'No description available'
}
