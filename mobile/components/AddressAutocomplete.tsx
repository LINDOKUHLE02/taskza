import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';

import { palette } from '@/constants/Colors';

export type AddressSelection = {
  formatted: string;
  street: string;
  suburb: string;
  city: string;
  postalCode: string;
  lat: number | null;
  lng: number | null;
  verified: boolean;
};

type PhotonProperties = {
  countrycode?: string;
  housenumber?: string;
  street?: string;
  name?: string;
  suburb?: string;
  district?: string;
  city?: string;
  locality?: string;
  postcode?: string;
};

type PhotonFeature = {
  properties?: PhotonProperties;
  geometry?: { coordinates?: [number, number] };
};

type AddressSuggestion = {
  selection: AddressSelection;
  main: string;
  secondary: string;
};

type Props = {
  label: string;
  value: AddressSelection | null;
  onChange: (selection: AddressSelection | null) => void;
  unit: string;
  onUnitChange: (unit: string) => void;
  isPickup?: boolean;
  error?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
};

const suggestionCache = new Map<string, AddressSuggestion[]>();
const PHOTON_SEARCH_URL = 'https://photon.komoot.io/api/';
const COUNTRY_SUFFIX = 'South Africa';

function formatPhotonFeature(feature: PhotonFeature): AddressSuggestion | null {
  const properties = feature.properties;
  const coordinates = feature.geometry?.coordinates;
  if (
    properties?.countrycode?.toUpperCase() !== 'ZA'
    || !coordinates
    || !Number.isFinite(coordinates[0])
    || !Number.isFinite(coordinates[1])
  ) {
    return null;
  }

  const houseNumber = properties.housenumber?.trim() ?? '';
  const streetName = properties.street?.trim() ?? '';
  const name = properties.name?.trim() ?? '';
  const street = [houseNumber, streetName].filter(Boolean).join(' ') || name;
  const suburb = properties.suburb?.trim() || properties.district?.trim() || '';
  const city = properties.city?.trim() || properties.locality?.trim() || '';
  const postalCode = properties.postcode?.trim() ?? '';
  const formatted = [street, suburb, city, postalCode, COUNTRY_SUFFIX]
    .filter(Boolean)
    .join(', ');
  const main = houseNumber && streetName
    ? `${houseNumber} ${streetName}`
    : name || streetName || street;
  const secondary = [suburb, city, postalCode].filter(Boolean).join(', ');

  if (!formatted || !main) return null;
  return {
    selection: {
      formatted,
      street,
      suburb,
      city,
      postalCode,
      lat: coordinates[1],
      lng: coordinates[0],
      verified: true,
    },
    main,
    secondary,
  };
}

function makeManualSelection(text: string): AddressSelection {
  const street = text.trim();
  const formatted = street
    ? /(?:,\s*)?south africa$/i.test(street)
      ? street
      : `${street}, ${COUNTRY_SUFFIX}`
    : '';
  return {
    formatted,
    street,
    suburb: '',
    city: '',
    postalCode: '',
    lat: null,
    lng: null,
    verified: false,
  };
}

export function AddressAutocomplete({
  label,
  value,
  onChange,
  unit,
  onUnitChange,
  isPickup = false,
  error,
  onLayout,
}: Props) {
  const isManual = value !== null && !value.verified;
  const isSelected = value?.verified === true;
  const [query, setQuery] = useState(value ? (value.verified ? value.formatted : value.street) : '');
  const [manualMode, setManualMode] = useState(isManual);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchComplete, setSearchComplete] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [unitExpanded, setUnitExpanded] = useState(Boolean(unit));
  const locationController = useRef<AbortController | null>(null);

  useEffect(() => {
    if (manualMode || isSelected || query.trim().length < 3) return undefined;

    const normalizedQuery = query.trim();
    const cacheKey = normalizedQuery.toLocaleLowerCase();
    const controller = new AbortController();
    const debounce = setTimeout(() => {
      setLoading(true);
      setSearchComplete(false);
      setSearchError(null);
      const cached = suggestionCache.get(cacheKey);
      if (cached) {
        setSuggestions(cached);
        setLoading(false);
        setSearchComplete(true);
        return;
      }

      const params = new URLSearchParams({
        q: normalizedQuery,
        limit: '6',
        lang: 'en',
        lat: '-25.7479',
        lon: '28.2293',
        bbox: '16.3,-35.0,33.0,-22.0',
      });

      void (async () => {
        try {
          const response = await fetch(`${PHOTON_SEARCH_URL}?${params.toString()}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error('Address search is temporarily unavailable.');
          const result = await response.json() as { features?: PhotonFeature[] };
          const matches = (result.features ?? [])
            .map(formatPhotonFeature)
            .filter((item): item is AddressSuggestion => item !== null);
          suggestionCache.set(cacheKey, matches);
          if (controller.signal.aborted) return;
          setSuggestions(matches);
          setSearchComplete(true);
        } catch (requestError) {
          if (controller.signal.aborted) return;
          setSuggestions([]);
          setSearchError(
            requestError instanceof Error && requestError.message === 'Address search is temporarily unavailable.'
              ? requestError.message
              : 'We couldn’t search addresses. Check your connection and try again.',
          );
          setSearchComplete(true);
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 400);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [isManual, isSelected, manualMode, query]);

  useEffect(() => () => locationController.current?.abort(), []);

  const selectSuggestion = (suggestion: AddressSuggestion) => {
    onChange(suggestion.selection);
    setQuery(suggestion.selection.formatted);
    setManualMode(false);
    setSuggestions([]);
    setLoading(false);
    setSearchComplete(false);
    setSearchError(null);
    setLocationError(null);
    Keyboard.dismiss();
  };

  const clearAddress = () => {
    onChange(null);
    setQuery('');
    setManualMode(false);
    setSuggestions([]);
    setLoading(false);
    setSearchComplete(false);
    setSearchError(null);
    setLocationError(null);
    Keyboard.dismiss();
  };

  const useManualAddress = () => {
    setManualMode(true);
    setSuggestions([]);
    setLoading(false);
    setSearchComplete(false);
    setSearchError(null);
    setLocationError(null);
    onChange(makeManualSelection(query));
  };

  const updateQuery = (text: string) => {
    setQuery(text);
    setSuggestions([]);
    setLoading(false);
    setSearchComplete(false);
    setSearchError(null);
    if (manualMode) onChange(makeManualSelection(text));
  };

  const handleCurrentLocation = async () => {
    if (locationLoading) return;
    locationController.current?.abort();
    const controller = new AbortController();
    locationController.current = controller;
    setLocationLoading(true);
    setLocationError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (controller.signal.aborted) return;
      if (!permission.granted) {
        setLocationError('Location permission is needed to use your current location.');
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (controller.signal.aborted) return;
      const params = new URLSearchParams({
        lat: String(current.coords.latitude),
        lon: String(current.coords.longitude),
        lang: 'en',
      });
      const response = await fetch(`https://photon.komoot.io/reverse?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Location lookup is temporarily unavailable.');
      const result = await response.json() as { features?: PhotonFeature[] };
      const feature = result.features?.find(
        (item) => item.properties?.countrycode?.toUpperCase() === 'ZA',
      );
      const suggestion = feature ? formatPhotonFeature(feature) : null;
      if (!suggestion) {
        setLocationError('We couldn’t identify a South African address at your current location.');
        return;
      }
      selectSuggestion(suggestion);
    } catch (locationRequestError) {
      if (controller.signal.aborted) return;
      setLocationError(
        locationRequestError instanceof Error
          && locationRequestError.message === 'Location lookup is temporarily unavailable.'
          ? locationRequestError.message
          : 'We couldn’t find your location. Check your connection and try again.',
      );
    } finally {
      if (!controller.signal.aborted) setLocationLoading(false);
    }
  };

  const dropdownVisible =
    !manualMode
    && !isSelected
    && query.trim().length >= 3
    && (loading || searchComplete);
  return (
    <View onLayout={onLayout} style={styles.container}>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={`${label} address`}
          autoCapitalize="words"
          autoCorrect={false}
          editable={!isSelected}
          onChangeText={updateQuery}
          placeholder={manualMode ? 'Type the full address' : `Search ${label.toLowerCase()} address`}
          placeholderTextColor={palette.muted}
          returnKeyType="search"
          style={[styles.input, error && styles.inputError, isSelected && styles.inputSelected]}
          value={query}
        />
        {isSelected || (isManual && query.length > 0) ? (
          <Pressable onPress={clearAddress} accessibilityRole="button" hitSlop={8} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {dropdownVisible ? (
        <View style={styles.dropdown}>
          {loading ? (
            <View style={styles.messageRow}>
              <ActivityIndicator size="small" color={palette.emeraldDark} />
              <Text style={styles.dropdownMessage}>Searching nearby addresses...</Text>
            </View>
          ) : searchError ? (
            <Text style={styles.errorMessage}>{searchError}</Text>
          ) : suggestions.length > 0 ? (
            suggestions.map((suggestion, index) => (
              <Pressable
                key={`${suggestion.selection.lat}-${suggestion.selection.lng}-${index}`}
                accessibilityRole="button"
                onPress={() => selectSuggestion(suggestion)}
                style={({ pressed }) => [styles.suggestion, pressed && styles.suggestionPressed]}
              >
                <Text numberOfLines={1} style={styles.suggestionMain}>{suggestion.main}</Text>
                {suggestion.secondary ? (
                  <Text numberOfLines={1} style={styles.suggestionSecondary}>{suggestion.secondary}</Text>
                ) : null}
              </Pressable>
            ))
          ) : (
            <Text style={styles.dropdownMessage}>No matches</Text>
          )}
        </View>
      ) : null}

      {isSelected ? (
        <View style={styles.selectedState}>
          <View style={styles.selectedDot} />
          <Text style={styles.selectedText}>Address selected</Text>
        </View>
      ) : null}
      {manualMode ? (
        <Text style={styles.manualNote}>
          Type at least 10 characters.{' '}
          Make sure it includes suburb and city so the tasker can find it.
        </Text>
      ) : null}
      {!manualMode && !isSelected ? (
        <Pressable onPress={useManualAddress} accessibilityRole="link" style={styles.manualLink}>
          <Text style={styles.manualLinkText}>Can&apos;t find it? Type the full address</Text>
        </Pressable>
      ) : null}

      {isPickup ? (
        <Pressable
          accessibilityRole="button"
          disabled={locationLoading}
          onPress={() => void handleCurrentLocation()}
          style={[styles.locationButton, locationLoading && styles.disabled]}
        >
          {locationLoading ? (
            <ActivityIndicator size="small" color={palette.emeraldDark} />
          ) : (
            <Text style={styles.locationIcon}>◎</Text>
          )}
          <Text style={styles.locationButtonText}>
            {locationLoading ? 'Finding your location...' : 'Use my current location'}
          </Text>
        </Pressable>
      ) : null}
      {locationError ? <Text style={styles.errorMessage}>{locationError}</Text> : null}
      {error ? <Text style={styles.errorMessage}>{error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: unitExpanded || Boolean(unit) }}
        onPress={() => setUnitExpanded((expanded) => !expanded)}
        style={styles.unitToggle}
      >
        <Text style={styles.unitToggleText}>
          {unitExpanded || unit ? 'Edit unit, complex or building details' : 'Add unit, complex or building details'}
        </Text>
        <Text style={styles.unitToggleIcon}>{unitExpanded || unit ? '−' : '+'}</Text>
      </Pressable>
      {unitExpanded || unit ? (
        <TextInput
          accessibilityLabel={`${label} unit, complex or building`}
          autoCapitalize="words"
          onChangeText={onUnitChange}
          placeholder="Unit, complex or building (optional)"
          placeholderTextColor={palette.muted}
          returnKeyType="done"
          style={styles.unitInput}
          value={unit}
        />
      ) : null}
      <Text style={styles.attribution}>Powered by OpenStreetMap / Photon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 18 },
  inputRow: { alignItems: 'center', flexDirection: 'row', position: 'relative' },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.text,
    flex: 1,
    fontSize: 15,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputError: { borderColor: palette.danger },
  inputSelected: { borderColor: '#86EFAC' },
  clearButton: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    marginLeft: -58,
    marginRight: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  clearButtonText: { color: palette.secondary, fontSize: 11, fontWeight: '700' },
  dropdown: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    overflow: 'hidden',
  },
  suggestion: { borderBottomColor: '#E2E8F0', borderBottomWidth: StyleSheet.hairlineWidth, padding: 12 },
  suggestionPressed: { backgroundColor: '#F0FDF4' },
  suggestionMain: { color: palette.navy, fontSize: 13, fontWeight: '800' },
  suggestionSecondary: { color: palette.secondary, fontSize: 11, marginTop: 3 },
  messageRow: { alignItems: 'center', flexDirection: 'row', gap: 8, padding: 12 },
  dropdownMessage: { color: palette.secondary, fontSize: 12, padding: 12 },
  errorMessage: { color: '#B91C1C', fontSize: 12, lineHeight: 17, marginTop: 7 },
  selectedState: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 7 },
  selectedDot: { backgroundColor: '#16A34A', borderRadius: 4, height: 8, width: 8 },
  selectedText: { color: '#15803D', fontSize: 11, fontWeight: '700' },
  manualLink: { alignSelf: 'flex-start', marginTop: 9, paddingVertical: 3 },
  manualLinkText: { color: palette.emeraldDark, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  manualNote: { color: palette.secondary, fontSize: 11, lineHeight: 16, marginTop: 7 },
  locationButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 7, marginTop: 10, paddingVertical: 4 },
  locationIcon: { color: palette.emeraldDark, fontSize: 17, fontWeight: '800' },
  locationButtonText: { color: palette.emeraldDark, fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.55 },
  unitToggle: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 8, marginTop: 10, paddingVertical: 4 },
  unitToggleText: { color: palette.navy, fontSize: 11, fontWeight: '700' },
  unitToggleIcon: { color: palette.emeraldDark, fontSize: 17, fontWeight: '700' },
  unitInput: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 10,
    borderWidth: 1,
    color: palette.text,
    fontSize: 13,
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  attribution: { color: palette.muted, fontSize: 9, marginTop: 8 },
});
