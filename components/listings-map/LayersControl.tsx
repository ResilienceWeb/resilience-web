import { useId, useState } from 'react'
import { HiOutlineMap } from 'react-icons/hi'
import { MAP_LAYERS, type MapLayerId } from '@helpers/nearbyPlaces'
import { Button } from '@components/ui/button'
import { Checkbox } from '@components/ui/checkbox'

interface LayersControlProps {
  available: MapLayerId[]
  visible: MapLayerId[]
  onChange: (visible: MapLayerId[]) => void
}

// Not a Popover: that renders into <body>, which a fullscreen map covers.
export default function LayersControl({
  available,
  visible,
  onChange,
}: LayersControlProps) {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()

  return (
    <div className="absolute top-3 left-3 z-1000 flex flex-col items-start gap-1">
      <Button
        variant="outline"
        aria-expanded={isOpen}
        aria-controls={`${id}-panel`}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-auto items-center gap-1 bg-white py-1 text-xs shadow-md"
      >
        <HiOutlineMap className="h-3 w-3" aria-hidden="true" />
        Also show
      </Button>
      <div
        id={`${id}-panel`}
        hidden={!isOpen}
        className="rounded-md border bg-white p-3 shadow-md"
      >
        <div className="flex flex-col gap-2">
          {MAP_LAYERS.filter((layer) => available.includes(layer.id)).map(
            (layer) => (
              <label
                key={layer.id}
                htmlFor={`${id}-${layer.id}`}
                className="flex cursor-pointer items-center gap-2 text-sm"
              >
                <Checkbox
                  id={`${id}-${layer.id}`}
                  checked={visible.includes(layer.id)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked === true
                        ? [...visible, layer.id]
                        : visible.filter((other) => other !== layer.id),
                    )
                  }
                />
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: layer.color }}
                />
                {layer.label}
              </label>
            ),
          )}
        </div>
      </div>
    </div>
  )
}
