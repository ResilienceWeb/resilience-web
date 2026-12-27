import { CircleMarker, Popup } from 'react-leaflet'
import {
  MAP_LAYERS,
  PLACE_KINDS,
  type MapLayerId,
  type NearbyPlace,
} from '@helpers/nearbyPlaces'

const COLORS = Object.fromEntries(
  MAP_LAYERS.map((layer) => [layer.id, layer.color]),
) as Record<MapLayerId, string>

/** Small dots rather than icons, so they aren't mistaken for listings. */
export default function NearbyPlaces({ places }: { places: NearbyPlace[] }) {
  return places.map((place) => {
    const kind = PLACE_KINDS[place.kind]
    return (
      <CircleMarker
        key={place.id}
        center={[place.lat, place.lon]}
        radius={6}
        className="nearby-place"
        pathOptions={{
          color: '#ffffff',
          weight: 1.5,
          fillColor: COLORS[kind.layer],
          fillOpacity: 0.85,
        }}
      >
        <Popup>
          <div className="flex flex-col gap-1 p-2">
            <h3 className="pr-4 text-base font-bold">
              {place.name ?? kind.label}
            </h3>
            {place.name && (
              <span className="text-sm text-gray-600">{kind.label}</span>
            )}
            <a
              href={`https://www.openstreetmap.org/${place.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:underline"
            >
              View on OpenStreetMap
            </a>
          </div>
        </Popup>
      </CircleMarker>
    )
  })
}
