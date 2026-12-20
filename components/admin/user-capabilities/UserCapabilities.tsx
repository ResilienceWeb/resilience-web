'use client'

import { toast } from 'sonner'
import { CAPABILITY_LABELS, type Capability } from '@helpers/capabilities'
import { Switch } from '@components/ui/switch'
import useUserCapabilities from '@hooks/user/useUserCapabilities'

export default function UserCapabilities({ userId }: { userId: string }) {
  const { capabilities, isPending, setCapability, isUpdating } =
    useUserCapabilities(userId)

  const handleToggle = (capability: Capability, enabled: boolean) => {
    setCapability(
      { capability, enabled },
      {
        onError: () =>
          toast.error("Couldn't update this capability", {
            description: "We've left it unchanged. Please try again.",
          }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        <h2 className="text-lg font-semibold">Capabilities</h2>
        <p className="text-sm text-muted-foreground">
          Let this person do things their webs may not have switched on
        </p>
      </div>
      <div className="rounded-md border">
        {Object.entries(CAPABILITY_LABELS).map(
          ([capability, { label, description }]) => (
            <div
              key={capability}
              className="flex items-center justify-between gap-4 border-b p-4 last:border-b-0"
            >
              <div className="flex flex-col gap-1">
                <p className="text-sm leading-none font-medium">{label}</p>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
              <Switch
                aria-label={label}
                checked={capabilities?.includes(capability) ?? false}
                onCheckedChange={(checked) =>
                  handleToggle(capability as Capability, checked)
                }
                disabled={isPending || isUpdating}
              />
            </div>
          ),
        )}
      </div>
    </div>
  )
}
