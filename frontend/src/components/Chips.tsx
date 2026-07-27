import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, RADIUS, FONT, SPACING } from '@/src/constants/theme';
import { roleByValue } from '@/src/constants/roles';

export function RoleBadge({ role, size = 32 }: { role?: string | null; size?: number }) {
  const r = roleByValue(role || undefined);
  const bg = r?.color || COLORS.info;
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={{ color: '#fff', fontSize: size * 0.35, fontWeight: '700' }}>{r?.short || '?'}</Text>
    </View>
  );
}

export function StatusChip({ color, label, testID }: { color: string; label: string; testID?: string }) {
  return (
    <View testID={testID} style={[styles.chip, { backgroundColor: color + '22', borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: 6,
    borderRadius: RADIUS.pill, borderWidth: 1, alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  chipText: { fontSize: FONT.sm, fontWeight: '600' },
});
