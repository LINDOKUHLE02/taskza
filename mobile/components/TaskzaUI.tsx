/**
 * Small shared pieces for the TaskZA mobile screens:
 *  - ScreenHeader: the navy title band used at the top of each tab
 *  - EmptyState: the friendly "nothing here yet" card with an optional action
 */

import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/constants/Colors';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>{title}</Text>
      {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function EmptyState({
  symbol,
  title,
  message,
  actionLabel,
  onAction,
}: {
  symbol: SymbolName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <SymbolView name={symbol} tintColor={palette.emeraldDark} size={30} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.emptyButton, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.emptyButtonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: palette.navy,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 22,
  },
  headerTitle: {
    color: palette.white,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  headerSubtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  empty: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 18,
    borderStyle: 'dashed',
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 18,
    paddingHorizontal: 24,
    paddingVertical: 34,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 18,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  emptyTitle: {
    color: palette.navy,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyMessage: {
    color: palette.secondary,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    maxWidth: 300,
    textAlign: 'center',
  },
  emptyButton: {
    backgroundColor: palette.emerald,
    borderRadius: 11,
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  emptyButtonText: {
    color: palette.navy,
    fontSize: 13,
    fontWeight: '800',
  },
});
