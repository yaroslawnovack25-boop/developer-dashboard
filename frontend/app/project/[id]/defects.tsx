import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useLocalSearchParams, useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { RoleBadge, StatusChip } from '@/src/components/Chips';
import { DEFECT_STATUSES, statusByValue, priorityByValue } from '@/src/constants/roles';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { api } from '@/src/api/client';

export default function ProjectDefects() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const q = status ? `&status_filter=${status}` : '';
    setItems(await api.get(`/defects?project_id=${id}${q}`));
  }, [id, status]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })();
  }, [load]));

  const filters = [{ value: null as any, label: 'Все' }, ...DEFECT_STATUSES.map(s => ({ value: s.value, label: s.label }))];

  return (
    <ScreenShell
      title="Замечания"
      subtitle={`${items.length} записей`}
      onAdd={() => router.push(`/defect/create?project_id=${id}`)}
      addLabel="Создать"
    >
      <View style={styles.chipsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}>
          {filters.map((f) => {
            const active = status === f.value;
            return (
              <Pressable key={String(f.value)} testID={`filter-chip-${f.value || 'all'}`} onPress={() => setStatus(f.value)} style={[styles.chip, active && styles.chipActive]}>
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
          <Ionicons name="checkmark-done-circle-outline" size={56} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>Нет замечаний</Text>
          <Pressable testID="empty-create-defect" onPress={() => router.push(`/defect/create?project_id=${id}`)} style={styles.emptyBtn}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Создать замечание</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          renderItem={({ item }) => {
            const st = statusByValue(item.status);
            const pr = priorityByValue(item.priority);
            const overdue = item.deadline && new Date(item.deadline) < new Date() && item.status !== 'closed';
            return (
              <Pressable testID={`defect-card-${item.id}`} onPress={() => router.push(`/defect/${item.id}`)} style={styles.card}>
                <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: 6 }}>
                  <StatusChip color={st.color} label={st.label} />
                  <View style={[styles.prBadge, { backgroundColor: pr.color + '22' }]}>
                    <Text style={{ color: pr.color, fontSize: 11, fontWeight: '700' }}>{pr.label}</Text>
                  </View>
                </View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
                <View style={styles.metaRow}>
                  <RoleBadge role={item.author_role} size={22} />
                  <Text style={styles.meta} numberOfLines={1}>{item.author_name}</Text>
                  {item.deadline ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="time-outline" size={14} color={overdue ? COLORS.error : COLORS.muted} />
                      <Text style={[styles.meta, overdue && { color: COLORS.error, fontWeight: '700' }]}>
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
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  chipsRow: { height: 56, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chip: { height: 36, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  chipTextActive: { color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptyBtn: { backgroundColor: COLORS.brand, paddingHorizontal: SPACING.xl, paddingVertical: 12, borderRadius: RADIUS.md, marginTop: SPACING.lg },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  prBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  title: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  desc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  meta: { fontSize: FONT.sm, color: COLORS.muted, flex: 1 },
});
