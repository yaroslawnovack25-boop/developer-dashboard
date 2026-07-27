import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, FONT } from '@/src/constants/theme';

type Props = {
  title: string;
  subtitle?: string;
  onAdd?: () => void;
  addLabel?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  testID?: string;
};

export function ScreenShell({ title, subtitle, onAdd, addLabel, right, children, testID }: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']} testID={testID}>
      <View style={styles.header}>
        <Pressable testID="shell-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.headerSub} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {right}
        {onAdd ? (
          <Pressable testID="shell-add" onPress={onAdd} style={styles.addBtn}>
            <Ionicons name="add" size={22} color="#fff" />
            {addLabel ? <Text style={styles.addLabel}>{addLabel}</Text> : null}
          </Pressable>
        ) : null}
      </View>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  headerSub: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 1 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: COLORS.brand,
  },
  addLabel: { color: '#fff', fontWeight: '700', fontSize: FONT.sm },
});
