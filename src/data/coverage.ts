/**
 * TaskZA Coverage Configuration
 *
 * Centrally managed list of supported service areas.
 * This is the single source of truth for which cities and suburbs
 * TaskZA operates in.  Add new areas here — they will appear in
 * the location selector, autocomplete, and any validation logic.
 */

export interface Suburb {
  id: string
  name: string
}

export interface CoverageArea {
  id: string
  city: string
  label: string
  country: string
  suburbs: Suburb[]
}

export const coverageAreas: CoverageArea[] = [
  {
    id: "pretoria",
    city: "Pretoria",
    label: "Pretoria, Gauteng",
    country: "South Africa",
    suburbs: [
      { id: "pretoria-centrum", name: "Pretoria Central" },
      { id: "pretoria-hatfield", name: "Hatfield" },
      { id: "pretoria-sandton", name: "Sandton" },
      { id: "pretoria-waterkloof", name: "Waterkloof" },
      { id: "pretoria-elysium", name: "Elysium" },
      { id: "pretoria-muckleneuk", name: "Muckleneuk" },
      { id: "pretoria-laughsdale", name: "Laughsdale" },
      { id: "pretoria-colbyn", name: "Colbyn" },
      { id: "pretoria-arcadia", name: "Arcadia" },
      { id: "pretoria-waverley", name: "Waverley" },
    ],
  },
  {
    id: "johannesburg",
    city: "Johannesburg",
    label: "Johannesburg, Gauteng",
    country: "South Africa",
    suburbs: [
      { id: "jh-braamfontein", name: "Braamfontein" },
      { id: "jh-melville", name: "Melville" },
      { id: "jh-sandton", name: "Sandton" },
      { id: "jh-roodepoort", name: "Roodepoort" },
      { id: "jh-midrand", name: "Midrand" },
      { id: "jh-jukskei", name: "Jukskei" },
      { id: "jh-newtown", name: "Newtown" },
      { id: "jh-roxbury", name: "Roxbury" },
    ],
  },
  {
    id: "cape-town",
    city: "Cape Town",
    label: "Cape Town, Western Cape",
    country: "South Africa",
    suburbs: [
      { id: "ct-city-bowl", name: "City Bowl" },
      { id: "ct-green-point", name: "Green Point" },
      { id: "ct-seapoint", name: "Sea Point" },
      { id: "ct-camps-bay", name: "Camps Bay" },
      { id: "ct-vantage", name: "V&A Waterfront" },
      { id: "ct-observatory", name: "Observatory" },
      { id: "ct-fish-hoek", name: "Fish Hoek" },
    ],
  },
  {
    id: "durban",
    city: "Durban",
    label: "Durban, KwaZulu-Natal",
    country: "South Africa",
    suburbs: [
      { id: "dbn-central", name: "Durban Central" },
      { id: "dbn-umhlanga", name: "Umhlanga" },
      { id: "dbn-north-harbour", name: "North Harbour" },
      { id: "dbn-westville", name: "Westville" },
      { id: "dbn-berea", name: "Berea" },
    ],
  },
]

/**
 * All suburb names as a flat list (for fuzzy search).
 */
export const allSuburbs: string[] = coverageAreas.flatMap(
  (area) => area.suburbs.map((s) => s.name)
)

/**
 * All city names as a flat list (for fuzzy search).
 */
export const allCities: string[] = coverageAreas.map((a) => a.city)

/**
 * Find a coverage area by its ID.
 */
export function getCoverageArea(id: string): CoverageArea | undefined {
  return coverageAreas.find((a) => a.id === id)
}

/**
 * Find a coverage area by city name (case-insensitive).
 */
export function findCoverageAreaByCity(city: string): CoverageArea | undefined {
  return coverageAreas.find(
    (a) => a.city.toLowerCase() === city.toLowerCase()
  )
}

/**
 * Returns true if a city/suburb string matches a supported area.
 */
export function isSupportedLocation(search: string): boolean {
  const s = search.toLowerCase().trim()
  return (
    coverageAreas.some(
      (a) =>
        a.city.toLowerCase() === s ||
        a.label.toLowerCase().includes(s)
    ) || allSuburbs.some((sub) => sub.toLowerCase().includes(s))
  )
}