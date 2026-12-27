import { useId, useState } from 'react'
import { HiOutlineMap } from 'react-icons/hi'
import { MAP_LAYERS, type MapLayerId } from '@helpers/nearbyPlaces'
import { Button } from '@components/ui/button'
import { Checkbox } from '@components/ui/checkbox'
import { LayerBadge } from './placeIcons'

interface LayersControlProps {
  available: MapLayerId[]
  visible: MapLayerId[]
  onChange: (visible: MapLayerId[]) => void
}

// Always open on wide screens; on narrow ones it would cover too much of the
// map, so a button opens it. Not a Popover: that renders into <body>, which a fullscreen map covers.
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
        className="flex h-auto items-center gap-1 bg-white py-1 text-xs shadow-md md:hidden"
      >
        <HiOutlineMap className="h-3 w-3" aria-hidden="true" />
        Also show
      </Button>
      <div
        id={`${id}-panel`}
        role="group"
        aria-label="Also show"
        className={`rounded-md border bg-white p-3 shadow-md md:block ${isOpen ? '' : 'hidden'}`}
      >
        <p
          aria-hidden="true"
          className="mb-2 hidden text-xs font-semibold text-gray-600 md:block"
        >
          Also show
        </p>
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
                <LayerBadge layer={layer.id} />
                {layer.label}
              </label>
            ),
          )}
        </div>
      </div>
    </div>
  )
}
