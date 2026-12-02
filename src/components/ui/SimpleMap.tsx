"use client"

import { useEffect, useRef, useState } from "react"

interface SimpleMapProps {
  latitude: number
  longitude: number
  zoom?: number
  className?: string
}

/**
 * Simple OpenStreetMap embed component.
 * Uses OSM iframe embed - no API key required.
 * Suitable for development and low-traffic production use.
 * For production with high traffic, consider Leaflet or Mapbox GL.
 */
export const SimpleMap = ({
  latitude,
  longitude,
  zoom = 15,
  className = "w-full h-64 rounded-lg border border-border",
}: SimpleMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapLoaded, setMapLoaded] = useState(false)

  useEffect(() => {
    if (!mapRef.current || mapLoaded) return

    // Create a simple OSM map link
    const osmUrl = `https://www.openstreetmap.org/#map=${zoom}/${latitude}/${longitude}`

    // We render an iframe in the component, no JS needed
    setMapLoaded(true)
  }, [latitude, longitude, zoom, mapLoaded])

  return (
    <div ref={mapRef} className={`${className} relative`}>
      <iframe
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${longitude - 0.01}%2C${latitude - 0.01}%2C${longitude + 0.01}%2C${latitude + 0.01}&layer=mapnik`}
        width="100%"
        height="100%"
        frameBorder="0"
        allowFullScreen
        className="w-full h-full rounded-lg"
        title="OpenStreetMap showing selected location"
      ></iframe>
      {latitude && longitude && (
        <a
          href={`https://www.openstreetmap.org/#map=${zoom}/${latitude}/${longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute right-2 top-2 z-10 text-xs bg-white/90 backdrop-blur px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
        >
          View on OpenStreetMap
        </a>
      )}
    </div>
  )
}