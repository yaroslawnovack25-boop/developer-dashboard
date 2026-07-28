import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { MODULES } from '@/src/constants/modules';
import { PROJECT_IMAGES, PROJECT_ACCENT, SKY_BRAND } from '@/src/constants/workers';
import { api } from '@/src/api/client';

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setP(await api.get(`/projects/${id}`)); } catch (e) { console.log(e); }
  }, [id]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  if (loading || !p) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={SKY_BRAND} />
        </View>
      </SafeAreaView>
    );
  }

  const accent = PROJECT_ACCENT[p.name] || SKY_BRAND;
  const coverUri = p.cover_image || PROJECT_IMAGES[p.name];

  const goto = (key: string) => {
    if (key === 'defects') router.push(`/project/${id}/defects`);
    else if (key === 'report') router.push(`/project/${id}/report`);
    else if (key === 'planned') router.push(`/project/${id}/planned`);
    else if (key === 'completed') router.push(`/project/${id}/completed`);
    else if (key === 'disputes') router.push(`/project/${id}/disputes`);
    else if (key === 'materials') router.push(`/project/${id}/materials`);
    else if (key === 'gpr') router.push(`/project/${id}/gpr`);
    else if (key === 'journals') router.push(`/project/${id}/journals`);
  };

  const counters: Record<string, number | null> = {
    defects: p.defects_count ?? 0,
    planned: p.planned_count ?? 0,
    completed: p.completed_count ?? 0,
    disputes: p.disputes_count ?? 0,
    materials: p.materials_count ?? 0,
    gpr: p.gpr_count ?? 0,
    journals: p.journals_count ?? 0,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={[styles.header, { backgroundColor: accent }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} testID="project-back">
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{p.name}</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{p.address}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        {coverUri && (
          <Image source={{ uri: coverUri }} style={styles.cover} contentFit="cover" />
        )}

        <View style={styles.metricsRow}>
          <View style={styles.metric}>
            <Text style={styles.metricNum}>{p.defects_count ?? 0}</Text>
            <Text style={styles.metricLabel}>Замечаний</Text>
          </View>
          <View style={[styles.metric, { backgroundColor: COLORS.warning + '18' }]}>
            <Text style={[styles.metricNum, { color: COLORS.warning }]}>{p.open_defects_count ?? 0}</Text>
            <Text style={styles.metricLabel}>Открытых</Text>
          </View>
          <View style={[styles.metric, { backgroundColor: COLORS.error + '18' }]}>
            <Text style={[styles.metricNum, { color: COLORS.error }]}>{p.overdue_count ?? 0}</Text>
            <Text style={styles.metricLabel}>Просрочено</Text>
          </View>
        </View>

        {p.description ? (
          <View style={styles.card}>
            <Text style={styles.sectionSmall}>О проекте</Text>
            <Text style={styles.desc}>{p.description}</Text>
            {(p.start_date || p.end_date) && (
              <View style={styles.datesRow}>
                {p.start_date && (
                  <View style={styles.dateBlock}>
                    <Text style={styles.dateLabel}>Начало</Text>
                    <Text style={styles.dateVal}>{new Date(p.start_date).toLocaleDateString('ru-RU')}</Text>
                  </View>
                )}
                {p.end_date && (
                  <View style={styles.dateBlock}>
                    <Text style={styles.dateLabel}>Сдача</Text>
                    <Text style={styles.dateVal}>{new Date(p.end_date).toLocaleDateString('ru-RU')}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Разделы проекта</Text>
        <View style={styles.grid}>
          {MODULES.filter(m => m.key !== 'overview').map((m) => (
            <Pressable
              key={m.key}
              testID={`module-${m.key}`}
              onPress={() => goto(m.key)}
              style={({ pressed }) => [styles.modCard, pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.modIcon, { backgroundColor: m.color + '22' }]}>
                <Ionicons name={m.icon as any} size={22} color={m.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modTitle}>{m.label}</Text>
                {counters[m.key] !== undefined && counters[m.key] !== null ? (
                  <Text style={styles.modCount}>{counters[m.key]}</Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: '#fff' },
  headerSub: { fontSize: FONT.sm, color: 'rgba(255,255,255,0.8)' },
  cover: { width: '100%', height: 180, borderRadius: RADIUS.lg, marginBottom: SPACING.md },
  metricsRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  metric: { flex: 1, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  metricNum: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface },
  metricLabel: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.lg,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md },
  sectionSmall: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  desc: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 6, lineHeight: 20 },
  datesRow: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.border },
  dateBlock: { flex: 1 },
  dateLabel: { fontSize: FONT.sm, color: COLORS.muted },
  dateVal: { fontSize: FONT.base, color: COLORS.onSurface, fontWeight: '700', marginTop: 2 },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md, marginBottom: SPACING.sm },
  grid: { gap: SPACING.sm, marginBottom: SPACING.md },
  modCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border },
  modIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modTitle: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  modCount: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
});
