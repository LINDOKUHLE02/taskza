import React from 'react';
import { useRouter } from 'expo-router';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/AuthContext';

const categories = [
  {
    id: 'parcel-pickup',
    title: 'Parcel Pickup',
    description: 'Deliver parcels and packages quickly',
    price: 'From R70',
    image: require('../../assets/taskza/categories/parcel-pickup.png'),
  },
  {
    id: 'shopping',
    title: 'Shopping',
    description: 'Grocery or item shopping for you',
    price: 'From R80',
    image: require('../../assets/taskza/categories/shopping.jpg'),
  },
  {
    id: 'queue-standing',
    title: 'Queue Standing',
    description: 'Stand in line while you wait',
    price: 'From R100',
    image: require('../../assets/taskza/categories/queue-standing.jpg'),
  },
  {
    id: 'document-delivery',
    title: 'Document Delivery',
    description: 'Important document transport',
    price: 'From R50',
    image: require('../../assets/taskza/categories/document-delivery.jpg'),
  },
  {
    id: 'car-errands',
    title: 'Car Errands',
    description: 'Fuel, wash, or maintenance runs',
    price: 'From R120',
    image: require('../../assets/taskza/categories/car-errands.jpg'),
  },
  {
    id: 'household-help',
    title: 'Household Help',
    description: 'Cleaning, organising, or home tasks',
    price: 'From R60',
    image: require('../../assets/taskza/categories/household-help.jpg'),
  },
  {
    id: 'pharmacy-pickup',
    title: 'Pharmacy Pickup',
    description: 'Collect items from a pharmacy',
    price: 'From R40',
    image: require('../../assets/taskza/categories/pharmacy-pickup.jpg'),
  },
  {
    id: 'pet-errands',
    title: 'Pet Errands',
    description: 'Vet visits, walking, and grooming',
    price: 'From R80',
    image: require('../../assets/taskza/categories/pet-errands.jpg'),
  },
  {
    id: 'custom-tasks',
    title: 'Custom Tasks',
    description: 'Tell us what you need',
    price: 'On request',
    image: require('../../assets/taskza/categories/custom-tasks.jpg'),
  },
];

const steps = [
  {
    n: '1',
    title: 'Describe your task',
    text: 'Pick a category, add details and set your budget.',
  },
  {
    n: '2',
    title: 'Get matched with verified taskers',
    text: 'Review profiles, ratings and pricing before accepting.',
  },
  {
    n: '3',
    title: 'Task completed, pay securely',
    text: 'Rate your tasker and pay through the platform.',
  },
];

export default function ClientHome({ guest }: { guest: boolean }) {
  const router = useRouter();
  const { profile } = useAuth();
  const firstName = profile?.fullName.trim().split(/\s+/)[0] || 'there';

  const handleCategoryPress = (categoryId: string) => {
    if (guest) {
      router.push('/sign-in');
      return;
    }
    router.push({
      pathname: '/booking/[category]',
      params: { category: categoryId },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>
              Task<Text style={styles.logoAccent}>ZA</Text>
            </Text>
            <Text style={styles.tagline}>Your errands. Handled.</Text>
          </View>

          {guest ? (
            <Pressable
              style={styles.loginPill}
              onPress={() => router.push('/sign-in')}
            >
              <Text style={styles.loginPillText}>Log in</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.profileButton}
              onPress={() => router.navigate('/profile')}
            >
              <Text style={styles.profileInitial}>
                {firstName[0]?.toUpperCase() ?? 'U'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={styles.locationRow}>
          <View>
            <Text style={styles.locationLabel}>YOUR LOCATION</Text>
            <Text style={styles.locationValue}>Pretoria, South Africa</Text>
          </View>
          <Text style={styles.locationPin}>⌖</Text>
        </View>

        <ImageBackground
          source={require('../../assets/taskza/hero.png')}
          style={styles.hero}
          imageStyle={styles.heroImage}
        >
          <View style={styles.heroOverlay}>
            <View style={styles.trustBadge}>
              <Text style={styles.trustBadgeText}>✓  VERIFIED TASKERS</Text>
            </View>

            <Text style={styles.heroTitle}>
              {guest ? 'Your everyday\nerrands, sorted.' : `Welcome, ${firstName}!`}
            </Text>

            <Text style={styles.heroDescription}>
              Book reliable local taskers to help with deliveries, shopping,
              and everyday tasks.
            </Text>

            {guest ? (
              <View style={styles.heroButtonRow}>
                <Pressable
                  style={[styles.heroButton, { marginTop: 0 }]}
                  onPress={() => router.push('/sign-up')}
                >
                  <Text style={styles.heroButtonText}>Sign up</Text>
                </Pressable>
                <Pressable
                  style={styles.heroGhost}
                  onPress={() => router.push('/sign-in')}
                >
                  <Text style={styles.heroGhostText}>Log in</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.heroButton}
                onPress={() => handleCategoryPress('custom-tasks')}
              >
                <Text style={styles.heroButtonText}>Book a task  →</Text>
              </Pressable>
            )}
          </View>
        </ImageBackground>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>What do you need done?</Text>
            <Text style={styles.sectionSubtitle}>
              Choose a service to get started
            </Text>
          </View>
        </View>

        <View style={styles.categoryGrid}>
          {categories.map((category) => (
            <Pressable
              key={category.id}
              style={({ pressed }) => [
                styles.categoryCard,
                pressed && styles.categoryPressed,
              ]}
              onPress={() => handleCategoryPress(category.id)}
            >
              <Image
                source={category.image}
                style={styles.categoryImage}
                resizeMode="cover"
              />
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryTitle}>{category.title}</Text>
                <Text style={styles.categoryDescription}>
                  {category.description}
                </Text>
                <Text style={styles.categoryPrice}>{category.price}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        {guest && (
          <View style={styles.stepsWrap}>
            <Text style={styles.sectionTitle}>How it works</Text>
            {steps.map((s) => (
              <View key={s.n} style={styles.step}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{s.n}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.categoryTitle}>{s.title}</Text>
                  <Text style={styles.stepText}>{s.text}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.bookingBanner}>
          <Text style={styles.bookingEyebrow}>NEED SOMETHING DIFFERENT?</Text>
          <Text style={styles.bookingTitle}>Have a custom task?</Text>
          <Text style={styles.bookingDescription}>
            Describe what you need and let taskers send you offers.
          </Text>
          <Pressable
            style={styles.customButton}
            onPress={() => handleCategoryPress('custom-tasks')}
          >
            <Text style={styles.customButtonText}>Explore custom tasks  →</Text>
          </Pressable>
        </View>

        <Text style={styles.footerText}>
          TaskZA · Your errands. Handled.
        </Text>
      </ScrollView>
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
  scrollContent: {
    paddingBottom: 35,
  },
  header: {
    backgroundColor: '#071D34',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -1,
  },
  logoAccent: {
    color: '#4ADE80',
  },
  tagline: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 1,
  },
  profileButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0A2640',
    borderWidth: 1,
    borderColor: '#36516A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    color: '#4ADE80',
    fontSize: 17,
    fontWeight: '700',
  },
  loginPill: {
    borderWidth: 1,
    borderColor: '#4ADE80',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  loginPillText: {
    color: '#4ADE80',
    fontWeight: '800',
    fontSize: 12,
  },
  locationRow: {
    backgroundColor: '#071D34',
    paddingHorizontal: 22,
    paddingBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationLabel: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  locationValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 5,
  },
  locationPin: {
    color: '#4ADE80',
    fontSize: 27,
  },
  hero: {
    height: 310,
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0A2640',
  },
  heroImage: {
    borderRadius: 20,
  },
  heroOverlay: {
    flex: 1,
    padding: 21,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(7, 29, 52, 0.58)',
  },
  trustBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
    borderColor: '#4ADE80',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 14,
  },
  trustBadgeText: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '900',
    letterSpacing: -0.7,
  },
  heroDescription: {
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 9,
    maxWidth: 290,
  },
  heroButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 17,
  },
  heroButton: {
    backgroundColor: '#4ADE80',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 17,
    alignSelf: 'flex-start',
    marginTop: 17,
  },
  heroButtonText: {
    color: '#071D34',
    fontSize: 12,
    fontWeight: '800',
  },
  heroGhost: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 17,
  },
  heroGhostText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  sectionHeading: {
    paddingHorizontal: 20,
    marginTop: 30,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#071D34',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sectionSubtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 5,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  categoryCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 13,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  categoryImage: {
    width: '100%',
    height: 112,
    backgroundColor: '#E2E8F0',
  },
  categoryInfo: {
    padding: 11,
  },
  categoryTitle: {
    color: '#071D34',
    fontSize: 13,
    fontWeight: '800',
  },
  categoryDescription: {
    color: '#64748B',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
    minHeight: 30,
  },
  categoryPrice: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8,
  },
  stepsWrap: {
    paddingHorizontal: 20,
    marginTop: 18,
    gap: 12,
  },
  step: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: '#071D34',
    fontWeight: '900',
  },
  stepText: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  bookingBanner: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: '#071D34',
    borderRadius: 17,
    padding: 20,
  },
  bookingEyebrow: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  bookingTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    marginTop: 9,
  },
  bookingDescription: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },
  customButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#4ADE80',
    borderRadius: 9,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginTop: 16,
  },
  customButtonText: {
    color: '#071D34',
    fontSize: 11,
    fontWeight: '800',
  },
  footerText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 25,
  },
});
