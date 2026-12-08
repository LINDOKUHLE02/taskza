
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useRequireAuth } from '@/hooks/useRequireAuth';
import { AddressAutocomplete, type AddressSelection } from '@/components/AddressAutocomplete';

const services: Record<string, { title: string; price: string; description: string }> = {
  'parcel-pickup': {
    title: 'Parcel Pickup',
    price: 'From R70',
    description: 'Have a parcel collected and delivered.',
  },
  shopping: {
    title: 'Shopping',
    price: 'From R80',
    description: 'Get groceries or other items purchased for you.',
  },
  'queue-standing': {
    title: 'Queue Standing',
    price: 'From R100',
    description: 'Have someone stand in a queue on your behalf.',
  },
  'document-delivery': {
    title: 'Document Delivery',
    price: 'From R50',
    description: 'Have important documents collected or delivered.',
  },
  'car-errands': {
    title: 'Car Errands',
    price: 'From R120',
    description: 'Get help with fuel, washing or other car errands.',
  },
  'household-help': {
    title: 'Household Help',
    price: 'From R60',
    description: 'Get help with cleaning, organising or home tasks.',
  },
  'pharmacy-pickup': {
    title: 'Pharmacy Pickup',
    price: 'From R40',
    description: 'Have pharmacy items collected for you.',
  },
  'pet-errands': {
    title: 'Pet Errands',
    price: 'From R80',
    description: 'Get help with pet-related errands.',
  },
  'custom-tasks': {
    title: 'Custom Task',
    price: 'Price on request',
    description: 'Tell us what you need done.',
  },
};

type Step5Details = {
  pickupSuburb: string;
  pickupCity: string;
  pickupPostalCode: string;
  destinationSuburb: string;
  destinationCity: string;
  destinationPostalCode: string;
  specialInstructions: string;
  pickupLat?: number;
  pickupLng?: number;
  destinationLat?: number;
  destinationLng?: number;
  pickupUnit?: string;
  destinationUnit?: string;
};

type Step5Draft = {
  p_pickup_address: string;
  p_destination_address: string;
  p_details: Step5Details;
};

function isAddressReady(address: AddressSelection | null) {
  return Boolean(address && (address.verified || address.street.trim().length >= 10));
}

function formatBookingAddress(address: AddressSelection | null, unit: string) {
  if (!address) return '';
  return [unit.trim(), address.formatted.trim()].filter(Boolean).join(', ');
}

function createStep5Draft(
  pickup: AddressSelection,
  destination: AddressSelection,
  pickupUnit: string,
  destinationUnit: string,
  specialInstructions: string,
): Step5Draft {
  return {
    p_pickup_address: formatBookingAddress(pickup, pickupUnit),
    p_destination_address: formatBookingAddress(destination, destinationUnit),
    p_details: {
      pickupSuburb: pickup.suburb,
      pickupCity: pickup.city,
      pickupPostalCode: pickup.postalCode,
      destinationSuburb: destination.suburb,
      destinationCity: destination.city,
      destinationPostalCode: destination.postalCode,
      specialInstructions: specialInstructions.trim(),
      ...(pickup.lat !== null ? { pickupLat: pickup.lat } : {}),
      ...(pickup.lng !== null ? { pickupLng: pickup.lng } : {}),
      ...(destination.lat !== null ? { destinationLat: destination.lat } : {}),
      ...(destination.lng !== null ? { destinationLng: destination.lng } : {}),
      ...(pickupUnit.trim() ? { pickupUnit: pickupUnit.trim() } : {}),
      ...(destinationUnit.trim() ? { destinationUnit: destinationUnit.trim() } : {}),
    },
  };
}

export default function BookingDetailsScreen() {
  const authorized = useRequireAuth();
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category: string }>();

  const service = services[category ?? ''] ?? services['custom-tasks'];

  const [taskDescription, setTaskDescription] = useState('');
  const [pickupAddress, setPickupAddress] = useState<AddressSelection | null>(null);
  const [destinationAddress, setDestinationAddress] = useState<AddressSelection | null>(null);
  const [pickupUnit, setPickupUnit] = useState('');
  const [destinationUnit, setDestinationUnit] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [step5Draft, setStep5Draft] = useState<Step5Draft | null>(null);
  const [formErrors, setFormErrors] = useState<{
    taskDescription?: string;
    pickupAddress?: string;
    destinationAddress?: string;
  }>({});
  const [showConfirmation, setShowConfirmation] = useState(false);
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const scrollViewportHeight = useRef(0);
  const keyboardVisible = useRef(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      keyboardVisible.current = true;
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      keyboardVisible.current = false;
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const keepDropdownVisible = (event: LayoutChangeEvent) => {
    if (!keyboardVisible.current) return;
    const { y, height } = event.nativeEvent.layout;
    const scrollY = Math.max(0, y + height - scrollViewportHeight.current + 18);
    scrollViewRef.current?.scrollTo({ y: scrollY, animated: true });
  };

  const measureScrollViewport = (event: LayoutChangeEvent) => {
    scrollViewportHeight.current = event.nativeEvent.layout.height;
  };

  const canReviewAddresses =
    isAddressReady(pickupAddress) && isAddressReady(destinationAddress);

  const handleContinue = () => {
    const nextErrors: typeof formErrors = {};
    if (!taskDescription.trim()) {
      nextErrors.taskDescription = 'Please describe what you need done.';
    }
    if (!isAddressReady(pickupAddress)) {
      nextErrors.pickupAddress = 'Select a suggested address or enter at least 10 characters manually.';
    }
    if (!isAddressReady(destinationAddress)) {
      nextErrors.destinationAddress = 'Select a suggested address or enter at least 10 characters manually.';
    }
    setFormErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0
      || !pickupAddress
      || !destinationAddress
    ) return;
    Keyboard.dismiss();
    setStep5Draft(
      createStep5Draft(
        pickupAddress,
        destinationAddress,
        pickupUnit,
        destinationUnit,
        specialInstructions,
      ),
    );
    setShowConfirmation(true);
  };

  const updatePickupAddress = (address: AddressSelection | null) => {
    setPickupAddress(address);
    setFormErrors((current) => ({ ...current, pickupAddress: undefined }));
    setStep5Draft(null);
    setShowConfirmation(false);
  };

  const updateDestinationAddress = (address: AddressSelection | null) => {
    setDestinationAddress(address);
    setFormErrors((current) => ({ ...current, destinationAddress: undefined }));
    setStep5Draft(null);
    setShowConfirmation(false);
  };

  const handleNextStep = () => {
    if (!step5Draft) return;
    Alert.alert(
      'Details captured',
      `Service: ${service.title}\n\nDescription: ${taskDescription.trim()}\n\nPickup: ${step5Draft.p_pickup_address}\n\nDestination: ${step5Draft.p_destination_address}\n\nYour details are ready for the next booking step. This has not been submitted yet.`,
      [{ text: 'Continue editing', style: 'cancel' }]
    );
  };

  if (!authorized) return null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={styles.headerBrand}>
            <Text style={styles.logo}>
              Task<Text style={styles.logoAccent}>ZA</Text>
            </Text>
            <Text style={styles.headerSubtitle}>BOOK A TASK</Text>
          </View>

          <View style={styles.headerSpacer} />
        </View>

        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            ref={scrollViewRef}
            onLayout={measureScrollViewport}
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            showsVerticalScrollIndicator={false}
          >
          <Text style={styles.stepLabel}>STEP 1 OF 3</Text>
          <Text style={styles.heading}>Tell us what you need.</Text>
          <Text style={styles.intro}>
            Give us a few details so we can match you with the right tasker.
          </Text>

          <View style={styles.serviceCard}>
            <View style={styles.serviceIcon}>
              <Text style={styles.serviceIconText}>✓</Text>
            </View>

            <View style={styles.serviceInfo}>
              <Text style={styles.serviceName}>{service.title}</Text>
              <Text style={styles.serviceDescription}>
                {service.description}
              </Text>
            </View>

            <Text style={styles.servicePrice}>{service.price}</Text>
          </View>

          {showConfirmation ? (
            <View style={styles.confirmationCard}>
              <Text style={styles.addressHeading}>Confirm your addresses</Text>
              <Text style={styles.confirmationLabel}>Pickup</Text>
              <Text selectable style={styles.confirmationAddress}>
                {step5Draft?.p_pickup_address}
              </Text>
              <Text style={styles.confirmationLabel}>Destination</Text>
              <Text selectable style={styles.confirmationAddress}>
                {step5Draft?.p_destination_address}
              </Text>
              {step5Draft?.p_details.specialInstructions ? (
                <>
                  <Text style={styles.confirmationLabel}>Delivery instructions</Text>
                  <Text selectable style={styles.confirmationAddress}>
                    {step5Draft.p_details.specialInstructions}
                  </Text>
                </>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowConfirmation(false)}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>Edit addresses</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.continueButton, pressed && styles.buttonPressed]}
                onPress={handleNextStep}
              >
                <Text style={styles.continueButtonText}>Continue →</Text>
              </Pressable>
              <Text style={styles.infoNoteText}>This mobile step is a draft and has not been submitted.</Text>
            </View>
          ) : (
            <>
              <Text style={styles.fieldLabel}>WHAT NEEDS TO BE DONE?</Text>
              <TextInput
                accessibilityLabel="Task description"
                value={taskDescription}
                onChangeText={(value) => {
                  setTaskDescription(value);
                  setFormErrors((current) => ({ ...current, taskDescription: undefined }));
                  setStep5Draft(null);
                }}
                placeholder="Describe the task in as much detail as possible..."
                placeholderTextColor="#94A3B8"
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.descriptionInput]}
              />
              {formErrors.taskDescription ? <Text style={styles.validationError}>{formErrors.taskDescription}</Text> : null}

              <Text style={styles.fieldLabel}>PICKUP ADDRESS</Text>
              <AddressAutocomplete
                label="Pickup"
                value={pickupAddress}
                onChange={updatePickupAddress}
                unit={pickupUnit}
                onUnitChange={(value) => {
                  setPickupUnit(value);
                  setStep5Draft(null);
                  setShowConfirmation(false);
                }}
                isPickup
                error={formErrors.pickupAddress}
                onLayout={keepDropdownVisible}
              />

              <Text style={styles.fieldLabel}>DESTINATION ADDRESS</Text>
              <AddressAutocomplete
                label="Destination"
                value={destinationAddress}
                onChange={updateDestinationAddress}
                unit={destinationUnit}
                onUnitChange={(value) => {
                  setDestinationUnit(value);
                  setStep5Draft(null);
                  setShowConfirmation(false);
                }}
                error={formErrors.destinationAddress}
                onLayout={keepDropdownVisible}
              />

              <Text style={styles.fieldLabel}>DELIVERY INSTRUCTIONS (OPTIONAL)</Text>
              <TextInput
                accessibilityLabel="Delivery instructions"
                value={specialInstructions}
                onChangeText={(value) => {
                  setSpecialInstructions(value);
                  setStep5Draft(null);
                  setShowConfirmation(false);
                }}
                placeholder="Add any useful delivery details..."
                placeholderTextColor="#94A3B8"
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.instructionsInput]}
              />

              <View style={styles.infoNote}>
                <Text style={styles.infoNoteTitle}>A quick note</Text>
                <Text style={styles.infoNoteText}>
                  Select a suggested address or enter a full manual address for both locations. This mobile step does not submit the task yet.
                </Text>
              </View>

              {!canReviewAddresses ? (
                <Text style={styles.reviewHint}>
                  Select a suggested address or manually enter both addresses to continue.
                </Text>
              ) : null}
              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  !canReviewAddresses && styles.buttonDisabled,
                  pressed && styles.buttonPressed,
                ]}
                onPress={handleContinue}
                disabled={!canReviewAddresses}
                accessibilityState={{ disabled: !canReviewAddresses }}
              >
                <Text style={styles.continueButtonText}>Review addresses →</Text>
              </Pressable>
            </>
          )}

          <Text style={styles.footer}>
            TaskZA · Your errands. Handled.
          </Text>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#071D34',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#071D34',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#0A2640',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 32,
  },
  headerBrand: {
    alignItems: 'center',
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -1,
  },
  logoAccent: {
    color: '#4ADE80',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    padding: 20,
    paddingBottom: 140,
  },
  flex: {
    flex: 1,
  },
  stepLabel: {
    color: '#059669',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.3,
    marginTop: 10,
  },
  heading: {
    color: '#071D34',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 9,
  },
  intro: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 22,
  },
  serviceCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE7E2',
    borderRadius: 15,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 26,
  },
  serviceIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  serviceIconText: {
    color: '#059669',
    fontSize: 19,
    fontWeight: '900',
  },
  serviceInfo: {
    flex: 1,
    paddingRight: 5,
  },
  serviceName: {
    color: '#071D34',
    fontSize: 13,
    fontWeight: '800',
  },
  serviceDescription: {
    color: '#64748B',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  servicePrice: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '900',
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 9,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: '#071D34',
    fontSize: 13,
    marginBottom: 20,
  },
  descriptionInput: {
    minHeight: 115,
  },
  addressHeading: {
    color: '#071D34',
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 12,
  },
  instructionsInput: {
    minHeight: 76,
    marginBottom: 0,
    textAlignVertical: 'top',
  },
  validationError: {
    color: '#B91C1C',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 12,
    marginTop: -12,
  },
  confirmationCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE7E2',
    borderRadius: 15,
    borderWidth: 1,
    marginBottom: 22,
    padding: 16,
  },
  confirmationLabel: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '900',
    marginTop: 10,
    textTransform: 'uppercase',
  },
  confirmationAddress: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  editButton: {
    alignSelf: 'flex-start',
    marginTop: 16,
    paddingVertical: 8,
  },
  editButtonText: {
    color: '#047857',
    fontSize: 13,
    fontWeight: '800',
  },
  infoNote: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 14,
    marginTop: 2,
    marginBottom: 22,
  },
  infoNoteTitle: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '900',
  },
  infoNoteText: {
    color: '#166534',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  continueButton: {
    backgroundColor: '#4ADE80',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  reviewHint: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  continueButtonText: {
    color: '#071D34',
    fontSize: 14,
    fontWeight: '900',
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 24,
  },
});
