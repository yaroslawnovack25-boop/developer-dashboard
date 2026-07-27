import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, ScrollView, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DEFECT_STATUSES, statusByValue, priorityByValue } from '@/src/constants/roles';
import { RoleBadge, StatusChip } from '@/src/components/Chips';
import { api } from '@/src/api/client';

type Defect = {
  id: string; title: string; description: string; status: string; priority: string;
  photos: string[]; author_name: string; author_role: string; assignee_name?: string | null;
  deadline?: string | null; created_at: string; project_id: string;
};

export default function Defects() {
  const [items, setItems] = useState<Defect[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const q = status ? `?status_filter=${status}` : '';
      const data = await api.get(`/defects${q}`);
      setItems(data || []);
    } catch (e) { console.log('defects load err', e); }
  }, [status]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filters = useMemo(() => [{ value: null as any, label: 'Все' }, ...DEFECT_STATUSES.map(s => ({ value: s.value, label: s.label }))], []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Замечания</Text>
          <Text style={styles.headerSubtitle}>{items.length} записей</Text>
        </View>
      </View>

      <View style={styles.chipsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}
        >
          {filters.map((f) => {
            const active = status === f.value;
            return (
              <Pressable
                key={String(f.value)}
                testID={`filter-chip-${f.value || 'all'}`}
                onPress={() => setStatus(f.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="clipboard-outline" size={56} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>Нет замечаний</Text>
          <Text style={styles.emptySub}>Создайте замечание из карточки проекта</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => {
            const st = statusByValue(item.status);
            const pr = priorityByValue(item.priority);
            const overdue = item.deadline && new Date(item.deadline) < new Date() && item.status !== 'closed';
            return (
              <Pressable
                testID={`defect-card-${item.id}`}
                onPress={() => router.push(`/defect/${item.id}`)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
              >
                <View style={styles.cardHead}>
                  <StatusChip color={st.color} label={st.label} testID={`defect-status-${item.id}`} />
                  <View style={[styles.prBadge, { backgroundColor: pr.color + '22' }]}>
                    <Text style={{ color: pr.color, fontSize: 11, fontWeight: '700' }}>{pr.label}</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
                <View style={styles.metaRow}>
                  <RoleBadge role={item.author_role} size={24} />
                  <Text style={styles.metaText} numberOfLines={1}>{item.author_name}</Text>
                  {item.deadline ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="time-outline" size={14} color={overdue ? COLORS.error : COLORS.muted} />
                      <Text style={[styles.metaText, overdue && { color: COLORS.error, fontWeight: '700' }]}>
                        {new Date(item.deadline).toLocaleDateString('ru-RU')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.onSurface, letterSpacing: -0.5 },
  headerSubtitle: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  chipsRow: { height: 56, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chip: {
    height: 36, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  chipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  chipTextActive: { color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptySub: { fontSize: FONT.base, color: COLORS.muted, marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  prBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  cardTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  cardDesc: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  metaText: { fontSize: FONT.sm, color: COLORS.muted, flex: 1 },
});
