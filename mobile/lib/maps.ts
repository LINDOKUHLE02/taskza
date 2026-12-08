export function normalizeMapAddress(address: string | null | undefined): string | null {
  const trimmed = address?.trim();
  if (!trimmed) return null;
  return /(?:,\s*)?south africa$/i.test(trimmed) ? trimmed : `${trimmed}, South Africa`;
}

export function getGoogleMapsSearchUrl(address: string | null | undefined): string | null {
  const query = normalizeMapAddress(address);
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function getGoogleMapsDirectionsUrl(
  origin: string | null | undefined,
  destination: string | null | undefined,
): string | null {
  const normalizedOrigin = normalizeMapAddress(origin);
  const normalizedDestination = normalizeMapAddress(destination);
  if (!normalizedOrigin || !normalizedDestination) return null;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(normalizedOrigin)}&destination=${encodeURIComponent(normalizedDestination)}`;
}
