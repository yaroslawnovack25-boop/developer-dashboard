import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { RoleBadge } from '@/src/components/Chips';
import { roleByValue } from '@/src/constants/roles';
import { useAuth } from '@/src/context/auth';

export default function Profile() {
  const { user, logout } = useAuth();
  const role = roleByValue(user?.role);

  const onLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: SPACING.xxxl }}>
        <View style={styles.hero}>
          <RoleBadge role={user?.role} size={80} />
          <Text style={styles.name}>{user?.full_name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={[styles.roleBadge, { backgroundColor: (role?.color || COLORS.info) + '22', borderColor: role?.color || COLORS.info }]}>
            <Text style={{ color: role?.color || COLORS.info, fontWeight: '700', fontSize: FONT.sm }}>
              {role?.label || 'Без роли'}
            </Text>
          </View>
          {user?.company ? <Text style={styles.company}>{user.company}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Аккаунт</Text>
          <Row icon="mail-outline" label="Email" value={user?.email || '—'} />
          <Row icon="briefcase-outline" label="Компания" value={user?.company || 'Не указано'} />
          <Row icon="calendar-outline" label="Регистрация" value={user?.created_at ? new Date(user.created_at).toLocaleDateString('ru-RU') : '—'} />
        </View>

        <Pressable testID="logout-button" onPress={onLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.logoutText}>Выйти из аккаунта</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={20} color={COLORS.muted} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center', paddingTop: SPACING.xl, paddingBottom: SPACING.xl,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  name: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  email: { fontSize: FONT.base, color: COLORS.muted, marginTop: 2 },
  roleBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: RADIUS.pill, borderWidth: 1, marginTop: SPACING.md },
  company: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: SPACING.sm },
  section: {
    margin: SPACING.lg, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden',
  },
  sectionTitle: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, padding: SPACING.md, paddingBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    padding: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  rowLabel: { fontSize: FONT.sm, color: COLORS.muted },
  rowValue: { fontSize: FONT.base, color: COLORS.onSurface, marginTop: 2 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm,
    marginHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.error + '55',
  },
  logoutText: { color: COLORS.error, fontWeight: '700', fontSize: FONT.base },
});
