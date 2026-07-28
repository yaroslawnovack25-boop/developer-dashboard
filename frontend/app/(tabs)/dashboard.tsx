import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DEFECT_STATUSES, PRIORITIES } from '@/src/constants/roles';
import { SKY_BRAND } from '@/src/constants/workers';
import { api } from '@/src/api/client';

type Dash = {
  projects_count: number; total_defects: number;
  by_status: Record<string, number>; by_priority: Record<string, number>;
  overdue: number; planned_total: number; completed_total: number;
  disputes_open: number; materials_expected: number; materials_delivered: number;
  gpr_total: number; journals_total: number;
  people_today: number; equipment_today: number;
  projects: { id: string; name: string; address: string; defects: number; open_defects: number; overdue: number; planned: number }[];
};

export default function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setD(await api.get('/dashboard')); } catch (e) { console.log(e); }
  }, []);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.brandHeader}><Text style={styles.brandTitle}>SkyGroup Development</Text></View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={SKY_BRAND} />
      </View>
    </SafeAreaView>
  );

  const maxSt = Math.max(1, ...Object.values(d?.by_status || {}));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.brandHeader}>
        <Text style={styles.brandTitle} testID="dashboard-brand">SkyGroup Development</Text>
        <Text style={styles.brandSub}>Общая сводка по всем проектам</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        {/* Top metrics */}
        <View style={styles.metricsRow}>
          <View testID="d-projects" style={[styles.metric, { backgroundColor: SKY_BRAND }]}>
            <Ionicons name="business" size={22} color="#fff" />
            <Text style={[styles.metricNum, { color: '#fff' }]}>{d?.projects_count ?? 0}</Text>
            <Text style={[styles.metricLabel, { color: 'rgba(255,255,255,0.75)' }]}>Проектов</Text>
          </View>
          <View testID="d-defects" style={styles.metric}>
            <Ionicons name="warning" size={22} color={COLORS.onSurface} />
            <Text style={styles.metricNum}>{d?.total_defects ?? 0}</Text>
            <Text style={styles.metricLabel}>Замечаний</Text>
          </View>
          <View testID="d-overdue" style={[styles.metric, { backgroundColor: COLORS.error }]}>
            <Ionicons name="time" size={22} color="#fff" />
            <Text style={[styles.metricNum, { color: '#fff' }]}>{d?.overdue ?? 0}</Text>
            <Text style={[styles.metricLabel, { color: 'rgba(255,255,255,0.85)' }]}>Просрочено</Text>
          </View>
        </View>

        {/* Today */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Сегодня на площадках</Text>
          <View style={styles.todayRow}>
            <View style={styles.todayItem}>
              <Ionicons name="people" size={24} color={SKY_BRAND} />
              <Text style={styles.todayNum}>{d?.people_today ?? 0}</Text>
              <Text style={styles.todayLabel}>чел.</Text>
            </View>
            <View style={styles.todayItem}>
              <Ionicons name="construct" size={24} color={COLORS.warning} />
              <Text style={styles.todayNum}>{d?.equipment_today ?? 0}</Text>
              <Text style={styles.todayLabel}>ед. техники</Text>
            </View>
          </View>
        </View>

        {/* Status bars */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Замечания по статусам</Text>
          <View style={{ gap: SPACING.sm, marginTop: SPACING.md }}>
            {DEFECT_STATUSES.map((s) => {
              const v = d?.by_status?.[s.value] || 0;
              const pct = (v / maxSt) * 100;
              return (
                <View key={s.value}>
                  <View style={styles.barHead}>
                    <Text style={styles.barLabel}>{s.label}</Text>
                    <Text style={[styles.barValue, { color: s.color }]}>{v}</Text>
                  </View>
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: s.color }]} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Priorities */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>По приоритетам</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.md }}>
            {PRIORITIES.map((p) => (
              <View key={p.value} style={[styles.prCard, { borderColor: p.color }]}>
                <Text style={[styles.prNum, { color: p.color }]}>{d?.by_priority?.[p.value] || 0}</Text>
                <Text style={styles.prLabel}>{p.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Module summary */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>По разделам</Text>
          <View style={styles.modGrid}>
            <ModCard icon="calendar" label="Плановые" value={d?.planned_total ?? 0} color="#FF9500" />
            <ModCard icon="checkmark-done" label="Выполненные" value={d?.completed_total ?? 0} color="#30D158" />
            <ModCard icon="chatbubbles" label="Споры" value={d?.disputes_open ?? 0} color="#AF52DE" />
            <ModCard icon="cube" label="Материал. ожид." value={d?.materials_expected ?? 0} color={COLORS.warning} />
            <ModCard icon="cube" label="Материал. дост." value={d?.materials_delivered ?? 0} color={COLORS.success} />
            <ModCard icon="stats-chart" label="ГПР" value={d?.gpr_total ?? 0} color="#00C7BE" />
            <ModCard icon="book" label="Журналы" value={d?.journals_total ?? 0} color={COLORS.info} />
          </View>
        </View>

        {/* Per project */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>По проектам</Text>
          <View style={{ gap: SPACING.sm, marginTop: SPACING.md }}>
            {(d?.projects || []).map((p) => (
              <Pressable
                key={p.id}
                testID={`dash-project-${p.id}`}
                onPress={() => router.push(`/project/${p.id}`)}
                style={styles.projRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.projName}>{p.name}</Text>
                  <Text style={styles.projAddr} numberOfLines={1}>{p.address}</Text>
                  <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: 4 }}>
                    <Text style={styles.projStat}>Замечаний: <Text style={styles.projStatN}>{p.defects}</Text></Text>
                    <Text style={styles.projStat}>Открытых: <Text style={[styles.projStatN, { color: COLORS.warning }]}>{p.open_defects}</Text></Text>
                    {p.overdue > 0 && <Text style={styles.projStat}>Просрочено: <Text style={[styles.projStatN, { color: COLORS.error }]}>{p.overdue}</Text></Text>}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ModCard({ icon, label, value, color }: any) {
  return (
    <View style={[styles.modCard, { borderColor: color + '55' }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.modNum, { color }]}>{value}</Text>
      <Text style={styles.modLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandHeader: { backgroundColor: SKY_BRAND, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.lg },
  brandTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  brandSub: { color: 'rgba(255,255,255,0.75)', fontSize: FONT.sm, marginTop: 2 },
  metricsRow: { flexDirection: 'row', gap: SPACING.sm },
  metric: { flex: 1, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'flex-start' },
  metricNum: { fontSize: 24, fontWeight: '800', color: COLORS.onSurface, marginTop: 4 },
  metricLabel: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  todayRow: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md },
  todayItem: { flex: 1, alignItems: 'center', padding: SPACING.md, backgroundColor: COLORS.surface, borderRadius: RADIUS.md },
  todayNum: { fontSize: 28, fontWeight: '800', color: COLORS.onSurface, marginTop: 4 },
  todayLabel: { fontSize: FONT.sm, color: COLORS.muted },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barLabel: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary },
  barValue: { fontSize: FONT.base, fontWeight: '700' },
  barBg: { height: 8, backgroundColor: COLORS.surfaceTertiary, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  prCard: { minWidth: '47%', flexGrow: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1.5 },
  prNum: { fontSize: 28, fontWeight: '800' },
  prLabel: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  modGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.md },
  modCard: { minWidth: '30%', flexGrow: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, alignItems: 'flex-start' },
  modNum: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  modLabel: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  projRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.md, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  projName: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  projAddr: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  projStat: { fontSize: FONT.sm, color: COLORS.muted },
  projStatN: { fontWeight: '700', color: COLORS.onSurface },
});
