import { Alert, Linking, Pressable, StyleSheet, Text } from 'react-native';

import { palette } from '@/constants/Colors';
import { getGoogleMapsDirectionsUrl, getGoogleMapsSearchUrl } from '@/lib/maps';

type MapButtonProps =
  | { address: string | null; label?: string; origin?: never; destination?: never }
  | { address?: never; label?: string; origin: string | null; destination: string | null };

export function MapButton(props: MapButtonProps) {
  const origin = props.origin?.trim();
  const destination = props.destination?.trim();
  const address = props.address?.trim();
  const isDirections = origin !== undefined || destination !== undefined;
  const disabled = isDirections
    ? !origin || !destination
    : !address;

  const openMap = async () => {
    if (disabled) return;
    const url = isDirections
      ? getGoogleMapsDirectionsUrl(origin, destination)
      : getGoogleMapsSearchUrl(address);
    if (!url) return;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to open Maps', 'We could not open this location in Google Maps.');
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => void openMap()}
      style={[styles.button, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.label}>{props.label ?? (isDirections ? 'Get directions' : 'Open in Maps')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  buttonDisabled: { opacity: 0.45 },
  label: { color: palette.emeraldDark, fontSize: 11, fontWeight: '800' },
});
