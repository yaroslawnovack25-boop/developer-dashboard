import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, SectionList, Pressable, ScrollView, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DEFECT_STATUSES, statusByValue, priorityByValue } from '@/src/constants/roles';
import { PROJECT_ACCENT, SKY_BRAND } from '@/src/constants/workers';
import { RoleBadge, StatusChip } from '@/src/components/Chips';
import { api } from '@/src/api/client';

type Defect = {
  id: string; title: string; description: string; status: string; priority: string;
  photos: string[]; author_name: string; author_role: string; assignee_name?: string | null;
  deadline?: string | null; created_at: string; project_id: string;
};
type Project = { id: string; name: string; address: string };

export default function Defects() {
  const [items, setItems] = useState<Defect[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const q = status ? `?status_filter=${status}` : '';
      const [d, p] = await Promise.all([api.get(`/defects${q}`), api.get('/projects')]);
      setItems(d || []); setProjects(p || []);
    } catch (e) { console.log('defects load err', e); }
  }, [status]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const sections = useMemo(() => {
    const map = new Map<string, Defect[]>();
    const source = projectFilter ? items.filter(i => i.project_id === projectFilter) : items;
    for (const d of source) {
      if (!map.has(d.project_id)) map.set(d.project_id, []);
      map.get(d.project_id)!.push(d);
    }
    return projects
      .filter(p => map.has(p.id))
      .map(p => ({ project: p, title: p.name, data: map.get(p.id)! }));
  }, [items, projects, projectFilter]);

  const statusFilters = [{ value: null as any, label: 'Все статусы' }, ...DEFECT_STATUSES.map(s => ({ value: s.value, label: s.label }))];
  const projectFilters = [{ id: null as any, name: 'Все проекты' }, ...projects];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.brandHeader}>
        <Text style={styles.brandTitle}>Замечания</Text>
        <Text style={styles.brandSub}>{items.length} записей · {sections.length} проект(ов)</Text>
      </View>

      <View style={styles.chipsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}>
          {projectFilters.map((p) => {
            const active = projectFilter === p.id;
            return (
              <Pressable key={String(p.id)} testID={`project-chip-${p.id || 'all'}`} onPress={() => setProjectFilter(p.id)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.chipsRow2}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}>
          {statusFilters.map((f) => {
            const active = status === f.value;
            return (
              <Pressable key={String(f.value)} testID={`filter-chip-${f.value || 'all'}`} onPress={() => setStatus(f.value)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={SKY_BRAND} /></View>
      ) : sections.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="clipboard-outline" size={56} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>Нет замечаний</Text>
          <Text style={styles.emptySub}>Создайте замечание из карточки проекта</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: SPACING.xxxl }}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderSectionHeader={({ section }) => {
            const p = (section as any).project as Project;
            const accent = PROJECT_ACCENT[p.name] || SKY_BRAND;
            return (
              <Pressable
                testID={`section-project-${p.id}`}
                onPress={() => router.push(`/project/${p.id}/defects`)}
                style={[styles.sectionHead, { borderLeftColor: accent }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>{p.name}</Text>
                  <Text style={styles.sectionSub} numberOfLines={1}>{p.address}</Text>
                </View>
                <View style={[styles.sectionBadge, { backgroundColor: accent + '22' }]}>
                  <Text style={{ color: accent, fontWeight: '700' }}>{section.data.length}</Text>
                </View>
              </Pressable>
            );
          }}
          renderItem={({ item }) => {
            const st = statusByValue(item.status);
            const pr = priorityByValue(item.priority);
            const overdue = item.deadline && new Date(item.deadline) < new Date() && item.status !== 'closed';
            return (
              <Pressable testID={`defect-card-${item.id}`} onPress={() => router.push(`/defect/${item.id}`)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
                <View style={styles.cardHead}>
                  <StatusChip color={st.color} label={st.label} testID={`defect-status-${item.id}`} />
                  <View style={[styles.prBadge, { backgroundColor: pr.color + '22' }]}>
                    <Text style={{ color: pr.color, fontSize: 11, fontWeight: '700' }}>{pr.label}</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
                <View style={styles.metaRow}>
                  <RoleBadge role={item.author_role} size={22} />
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
  brandHeader: { backgroundColor: SKY_BRAND, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.lg },
  brandTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  brandSub: { color: 'rgba(255,255,255,0.75)', fontSize: FONT.sm, marginTop: 2 },
  chipsRow: { height: 52, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chipsRow2: { height: 52, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chip: { height: 34, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: SKY_BRAND, borderColor: SKY_BRAND },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  chipTextActive: { color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptySub: { fontSize: FONT.base, color: COLORS.muted, marginTop: 4, textAlign: 'center' },
  sectionHead: {
    marginHorizontal: SPACING.lg, marginTop: SPACING.md, padding: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md,
    borderLeftWidth: 4, borderWidth: 1, borderColor: COLORS.border,
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
  },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '800', color: COLORS.onSurface },
  sectionSub: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  sectionBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill },
  card: { marginHorizontal: SPACING.lg, marginTop: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  prBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  cardTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  cardDesc: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  metaText: { fontSize: FONT.sm, color: COLORS.muted, flex: 1 },
});
