import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DEFECT_STATUSES, PRIORITIES } from '@/src/constants/roles';
import { api } from '@/src/api/client';

type Stats = {
  total_defects: number;
  by_status: Record<string, number>;
  by_priority: Record<string, number>;
  overdue: number;
  projects_count: number;
};

export default function StatsScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/stats');
      setStats(data);
    } catch (e) { console.log('stats err', e); }
  }, []);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Статистика</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={COLORS.brand} />
        </View>
      </SafeAreaView>
    );
  }

  const maxStatus = Math.max(1, ...Object.values(stats?.by_status || {}));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Статистика</Text>
        <Text style={styles.headerSubtitle}>Общий обзор</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={styles.metricsRow}>
          <View testID="metric-projects" style={[styles.metric, { backgroundColor: COLORS.brand }]}>
            <Ionicons name="business" size={22} color="#fff" />
            <Text style={[styles.metricNum, { color: '#fff' }]}>{stats?.projects_count ?? 0}</Text>
            <Text style={[styles.metricLabel, { color: 'rgba(255,255,255,0.7)' }]}>Проектов</Text>
          </View>
          <View testID="metric-defects" style={styles.metric}>
            <Ionicons name="warning" size={22} color={COLORS.onSurface} />
            <Text style={styles.metricNum}>{stats?.total_defects ?? 0}</Text>
            <Text style={styles.metricLabel}>Замечаний</Text>
          </View>
          <View testID="metric-overdue" style={[styles.metric, { backgroundColor: COLORS.error }]}>
            <Ionicons name="time" size={22} color="#fff" />
            <Text style={[styles.metricNum, { color: '#fff' }]}>{stats?.overdue ?? 0}</Text>
            <Text style={[styles.metricLabel, { color: 'rgba(255,255,255,0.8)' }]}>Просрочено</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>По статусам</Text>
          <View style={{ gap: SPACING.sm, marginTop: SPACING.md }}>
            {DEFECT_STATUSES.map((s) => {
              const v = stats?.by_status?.[s.value] || 0;
              const pct = (v / maxStatus) * 100;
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

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>По приоритетам</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.md }}>
            {PRIORITIES.map((p) => (
              <View key={p.value} style={[styles.prCard, { borderColor: p.color }]}>
                <Text style={[styles.prNum, { color: p.color }]}>{stats?.by_priority?.[p.value] || 0}</Text>
                <Text style={styles.prLabel}>{p.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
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
  metricsRow: { flexDirection: 'row', gap: SPACING.sm },
  metric: {
    flex: 1, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'flex-start',
  },
  metricNum: { fontSize: 24, fontWeight: '800', color: COLORS.onSurface, marginTop: 4 },
  metricLabel: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  section: {
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.lg,
    borderWidth: 1, borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barLabel: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary },
  barValue: { fontSize: FONT.base, fontWeight: '700' },
  barBg: { height: 8, backgroundColor: COLORS.surfaceTertiary, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  prCard: {
    minWidth: '47%', flexGrow: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.md, borderWidth: 1.5,
  },
  prNum: { fontSize: 28, fontWeight: '800' },
  prLabel: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
});
