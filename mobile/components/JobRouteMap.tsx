import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, UrlTile, type Region } from 'react-native-maps';
import * as Location from 'expo-location';

import { palette } from '@/constants/Colors';
import { MapButton } from '@/components/MapButton';
import { normalizeMapAddress } from '@/lib/maps';

type Coordinates = {
  latitude: number;
  longitude: number;
};

type RouteLeg = {
  coordinates: Coordinates[];
  distanceMeters: number;
  durationSeconds: number;
};

type RoutePreview = {
  currentLocation: Coordinates | null;
  pickup: Coordinates | null;
  destination: Coordinates | null;
  toPickup: RouteLeg | null;
  toDestination: RouteLeg | null;
};

type NominatimResult = {
  lat: string;
  lon: string;
};

type OsrmResponse = {
  code?: string;
  message?: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: string;
  }[];
};

type GeocodeErrors = {
  pickup: string | null;
  destination: string | null;
};

type LocationPermissionState = 'pending' | 'granted' | 'denied' | 'not_requested';

const NOMINATIM_USER_AGENT = 'TaskZA mobile app/1.0';
const geocodeCache = new Map<string, Coordinates>();
let geocodeQueue: Promise<void> = Promise.resolve();
let lastGeocodeStartedAt = 0;

function createAbortError() {
  const error = new Error('Request was cancelled.');
  error.name = 'AbortError';
  return error;
}

function waitForGeocodeSlot(signal: AbortSignal) {
  const waitMs = Math.max(0, 1000 - (Date.now() - lastGeocodeStartedAt));
  if (waitMs === 0) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener('abort', abort);
      resolve();
    };
    const timer = setTimeout(finish, waitMs);
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      reject(createAbortError());
    };

    if (signal.aborted) {
      abort();
    } else {
      signal.addEventListener('abort', abort, { once: true });
    }
  });
}

function geocodeAddress(address: string, signal: AbortSignal): Promise<Coordinates> {
  const normalizedAddress = normalizeMapAddress(address);
  if (!normalizedAddress) {
    return Promise.reject(new Error('Address is not specified.'));
  }

  const cacheKey = normalizedAddress.trim().toLocaleLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const request = geocodeQueue.then(async () => {
    await waitForGeocodeSlot(signal);
    if (signal.aborted) throw createAbortError();

    const params = new URLSearchParams({
      q: normalizedAddress,
      format: 'json',
      countrycodes: 'za',
      limit: '1',
    });
    lastGeocodeStartedAt = Date.now();

    let response: Response;
    try {
      response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': NOMINATIM_USER_AGENT,
        },
        signal,
      });
    } catch {
      if (signal.aborted) throw createAbortError();
      throw new Error('Address lookup failed. Check your internet connection.');
    }

    if (!response.ok) {
      throw new Error(
        response.status === 429
          ? 'Address lookup is busy. Please try again shortly.'
          : 'Address lookup is temporarily unavailable.',
      );
    }

    const results = (await response.json()) as NominatimResult[];
    const result = results[0];
    if (!result) throw new Error('No matching address was found.');

    const coordinates = {
      latitude: Number(result.lat),
      longitude: Number(result.lon),
    };
    if (!Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude)) {
      throw new Error('The address lookup returned invalid coordinates.');
    }

    geocodeCache.set(cacheKey, coordinates);
    return coordinates;
  });

  geocodeQueue = request.then(
    () => undefined,
    () => undefined,
  );
  return request;
}

function decodePolyline(encoded: string): Coordinates[] {
  const points: Coordinates[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    latitude += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    longitude += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }

  return points;
}

async function fetchOsrmRoute(
  origin: Coordinates,
  destination: Coordinates,
  signal: AbortSignal,
): Promise<RouteLeg> {
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  let response: Response;
  try {
    response = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=polyline`,
      { signal },
    );
  } catch {
    if (signal.aborted) throw createAbortError();
    throw new Error('Route calculation failed. Check your internet connection.');
  }

  if (!response.ok) throw new Error('The routing service is temporarily unavailable.');
  const result = (await response.json()) as OsrmResponse;
  const route = result.routes?.[0];
  if (result.code !== 'Ok' || !route) {
    throw new Error(result.message || 'No driving route could be found.');
  }

  return {
    coordinates: decodePolyline(route.geometry),
    distanceMeters: route.distance,
    durationSeconds: route.duration,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes === 0 ? `${hours} hr` : `${hours} hr ${remainingMinutes} min`;
}

function getMapRegion(points: Coordinates[]): Region | null {
  if (points.length === 0) return null;

  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);

  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max((maxLatitude - minLatitude) * 1.5, 0.02),
    longitudeDelta: Math.max((maxLongitude - minLongitude) * 1.5, 0.02),
  };
}

function AddressFallback({ label, address }: { label: string; address: string | null }) {
  if (!address?.trim()) return null;

  return (
    <View style={styles.fallback}>
      <Text style={styles.fallbackLabel}>{label}</Text>
      <Text selectable style={styles.fallbackAddress}>{address.trim()}</Text>
      <MapButton address={address} />
    </View>
  );
}

export function JobRouteMap({
  pickupAddress,
  destinationAddress,
  locationPermission,
}: {
  pickupAddress: string | null;
  destinationAddress: string | null;
  locationPermission?: LocationPermissionState;
}) {
  const [loading, setLoading] = useState(true);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [geocodeErrors, setGeocodeErrors] = useState<GeocodeErrors>({
    pickup: null,
    destination: null,
  });
  const [preview, setPreview] = useState<RoutePreview | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      setLoading(true);
      setLocationNotice(null);
      setRouteError(null);
      setGeocodeErrors({ pickup: null, destination: null });
      setPreview(null);

      let currentLocation: Coordinates | null = null;
      if (locationPermission === 'pending') return;
      try {
        const permission = locationPermission === undefined
          ? await Location.requestForegroundPermissionsAsync()
          : { granted: locationPermission === 'granted' };
        if (permission.granted) {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          currentLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
        } else {
          setLocationNotice(
            'Location permission is off. Distance and time to the pickup are unavailable.',
          );
          if (locationPermission === 'not_requested') {
            setLocationNotice('Location permission will be requested when this job is active.');
          }
        }
      } catch {
        if (signal.aborted) return;
        setLocationNotice(
          'Could not access your location. Distance and time to the pickup are unavailable.',
        );
      }

      const geocodeResults = await Promise.allSettled([
        pickupAddress?.trim()
          ? geocodeAddress(pickupAddress, signal)
          : Promise.reject(new Error('Pickup address is not specified.')),
        destinationAddress?.trim()
          ? geocodeAddress(destinationAddress, signal)
          : Promise.reject(new Error('Destination address is not specified.')),
      ]);
      if (signal.aborted) return;

      const pickup =
        geocodeResults[0].status === 'fulfilled' ? geocodeResults[0].value : null;
      const destination =
        geocodeResults[1].status === 'fulfilled' ? geocodeResults[1].value : null;
      setGeocodeErrors({
        pickup:
          pickup === null
            ? getErrorMessage(
                geocodeResults[0].status === 'rejected'
                  ? geocodeResults[0].reason
                  : new Error('Pickup address is not specified.'),
              )
            : null,
        destination:
          destination === null
            ? getErrorMessage(
                geocodeResults[1].status === 'rejected'
                  ? geocodeResults[1].reason
                  : new Error('Destination address is not specified.'),
              )
            : null,
      });

      let toPickup: RouteLeg | null = null;
      let toDestination: RouteLeg | null = null;
      const errors: string[] = [];

      if (currentLocation && pickup) {
        try {
          toPickup = await fetchOsrmRoute(currentLocation, pickup, signal);
        } catch (error) {
          if (signal.aborted) return;
          errors.push(`You to pickup: ${getErrorMessage(error)}`);
        }
      }
      if (pickup && destination) {
        try {
          toDestination = await fetchOsrmRoute(pickup, destination, signal);
        } catch (error) {
          if (signal.aborted) return;
          errors.push(`Pickup to destination: ${getErrorMessage(error)}`);
        }
      }

      if (signal.aborted) return;
      setRouteError(errors.length > 0 ? errors.join(' ') : null);
      setPreview({ currentLocation, pickup, destination, toPickup, toDestination });
      setLoading(false);
    };

    void load();
    return () => controller.abort();
  }, [destinationAddress, locationPermission, pickupAddress]);

  const mapPoints = useMemo(() => {
    if (!preview) return [];
    return [
      preview.currentLocation,
      preview.pickup,
      preview.destination,
      ...(preview.toPickup?.coordinates ?? []),
      ...(preview.toDestination?.coordinates ?? []),
    ].filter((point): point is Coordinates => point !== null);
  }, [preview]);
  const region = useMemo(() => getMapRegion(mapPoints), [mapPoints]);
  const hasFallback = Boolean(geocodeErrors.pickup || geocodeErrors.destination || routeError);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Route preview</Text>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={styles.muted}>Finding addresses and calculating routes…</Text>
        </View>
      ) : region ? (
        <MapView
          initialRegion={region}
          mapType="none"
          scrollEnabled
          style={styles.map}
          zoomEnabled
        >
          <UrlTile
            maximumZ={19}
            tileSize={256}
            urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            zIndex={-1}
          />
          {preview?.currentLocation ? (
            <Marker coordinate={preview.currentLocation} title="Your location" pinColor="#2563EB" />
          ) : null}
          {preview?.pickup ? <Marker coordinate={preview.pickup} title="Pickup" pinColor="#059669" /> : null}
          {preview?.destination ? (
            <Marker coordinate={preview.destination} title="Destination" pinColor="#DC2626" />
          ) : null}
          {preview?.toPickup ? (
            <Polyline coordinates={preview.toPickup.coordinates} strokeColor="#2563EB" strokeWidth={4} />
          ) : null}
          {preview?.toDestination ? (
            <Polyline
              coordinates={preview.toDestination.coordinates}
              strokeColor="#059669"
              strokeWidth={4}
            />
          ) : null}
        </MapView>
      ) : (
        <View style={styles.noMap}>
          <Text style={styles.muted}>The map is unavailable for these addresses.</Text>
        </View>
      )}

      <Text style={styles.attribution}>© OpenStreetMap contributors</Text>

      {locationNotice ? <Text style={styles.notice}>{locationNotice}</Text> : null}
      {routeError ? <Text style={styles.error}>{routeError}</Text> : null}

      <View style={styles.legs}>
        {preview?.toPickup ? (
          <View style={styles.leg}>
            <Text style={styles.legTitle}>You → Pickup</Text>
            <Text style={styles.legValue}>
              {formatDistance(preview.toPickup.distanceMeters)} ·{' '}
              {formatDuration(preview.toPickup.durationSeconds)}
            </Text>
          </View>
        ) : null}
        {preview?.toDestination ? (
          <View style={styles.leg}>
            <Text style={styles.legTitle}>Pickup → Destination</Text>
            <Text style={styles.legValue}>
              {formatDistance(preview.toDestination.distanceMeters)} ·{' '}
              {formatDuration(preview.toDestination.durationSeconds)}
            </Text>
          </View>
        ) : null}
      </View>

      {geocodeErrors.pickup ? (
        <View>
          <Text style={styles.error}>Pickup address lookup: {geocodeErrors.pickup}</Text>
          <AddressFallback label="Pickup address" address={pickupAddress} />
        </View>
      ) : null}
      {geocodeErrors.destination ? (
        <View>
          <Text style={styles.error}>Destination address lookup: {geocodeErrors.destination}</Text>
          <AddressFallback label="Destination address" address={destinationAddress} />
        </View>
      ) : null}
      {hasFallback && !geocodeErrors.pickup && !geocodeErrors.destination ? (
        <View style={styles.fallbackButtons}>
          <MapButton address={pickupAddress} />
          <MapButton address={destinationAddress} />
          <MapButton
            label="Get directions"
            origin={pickupAddress}
            destination={destinationAddress}
          />
        </View>
      ) : null}

      <Text style={styles.note}>Estimated time doesn&apos;t include live traffic.</Text>
      {preview?.currentLocation ? (
        <Text style={styles.note}>
          Your current location is sent to the public OSRM routing service to estimate the route.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
  },
  title: { color: '#0F172A', fontSize: 15, fontWeight: '800', marginBottom: 8 },
  loading: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 9,
    height: 190,
    justifyContent: 'center',
  },
  map: { borderRadius: 12, height: 220, overflow: 'hidden', width: '100%' },
  noMap: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    height: 120,
    justifyContent: 'center',
    padding: 12,
  },
  attribution: { color: '#64748B', fontSize: 10, marginTop: 4, textAlign: 'right' },
  muted: { color: '#64748B', fontSize: 12 },
  notice: { color: '#475569', fontSize: 12, marginTop: 9 },
  error: { color: '#B91C1C', fontSize: 12, marginTop: 8 },
  legs: { gap: 8, marginTop: 10 },
  leg: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  legTitle: { color: '#334155', fontSize: 12, fontWeight: '700' },
  legValue: { color: '#0F172A', fontSize: 13, fontWeight: '800', marginTop: 3 },
  fallback: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
    padding: 10,
  },
  fallbackLabel: { color: '#334155', fontSize: 12, fontWeight: '800' },
  fallbackAddress: { color: '#475569', fontSize: 12, marginTop: 4 },
  fallbackButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { color: '#64748B', fontSize: 10, marginTop: 8 },
});
