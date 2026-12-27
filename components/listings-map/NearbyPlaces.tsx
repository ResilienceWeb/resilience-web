import { Marker, Popup } from 'react-leaflet'
import {
  PLACE_KINDS,
  WHEELCHAIR_LABELS,
  type NearbyPlace,
} from '@helpers/nearbyPlaces'
import { formatOpeningHours } from '@helpers/openingHours'
import { placeMarkerIcon } from './placeIcons'

function PlaceDetails({ place }: { place: NearbyPlace }) {
  const kind = PLACE_KINDS[place.kind].label
  const hours = place.hours ? formatOpeningHours(place.hours) : null
  const subtitle = [
    place.name && kind,
    place.operator && `Run by ${place.operator}`,
  ].filter(Boolean)
  const links = [
    { label: 'Website', href: place.website },
    {
      label: 'Directions',
      href: `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`,
    },
    {
      label: 'View on OpenStreetMap',
      href: `https://www.openstreetmap.org/${place.id}`,
    },
  ]

  return (
    <div className="flex flex-col gap-2 p-2 text-sm">
      <div>
        <h3 className="pr-4 text-base font-bold">{place.name ?? kind}</h3>
        {subtitle.length > 0 && (
          <div className="text-gray-600">{subtitle.join(' · ')}</div>
        )}
      </div>
      {place.address && <div>{place.address}</div>}
      {hours && (
        <ul aria-label="Opening hours">
          {hours.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {place.wheelchair && <div>{WHEELCHAIR_LABELS[place.wheelchair]}</div>}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {links.map(
          ({ label, href }) =>
            href && (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                {label}
              </a>
            ),
        )}
      </div>
    </div>
  )
}

export default function NearbyPlaces({ places }: { places: NearbyPlace[] }) {
  return places.map((place) => (
    <Marker
      key={place.id}
      position={[place.lat, place.lon]}
      icon={placeMarkerIcon(place.kind)}
      title={place.name ?? PLACE_KINDS[place.kind].label}
      // Markers further south stack on top, which would hide listings.
      zIndexOffset={-10000}
    >
      <Popup>
        <PlaceDetails place={place} />
      </Popup>
    </Marker>
  ))
}
