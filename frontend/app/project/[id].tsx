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
import { api } from '@/src/api/client';

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const load = useCallback(async () => {
    try { setP(await api.get(`/projects/${id}`)); } catch (e) { console.log(e); }
  }, [id]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  const generateReport = async () => {
    try {
      setAiLoading(true); setAiReport(null);
      const r = await api.post('/ai/generate-report', { project_id: id });
      setAiReport(r.report);
    } catch (e: any) { setAiReport('Ошибка: ' + e.message); }
    finally { setAiLoading(false); }
  };

  if (loading || !p) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={COLORS.brand} />
        </View>
      </SafeAreaView>
    );
  }

  const goto = (key: string) => {
    if (key === 'defects') router.push(`/project/${id}/defects`);
    else if (key === 'report') router.push(`/project/${id}/report`);
    else if (key === 'planned') router.push(`/project/${id}/planned`);
    else if (key === 'completed') router.push(`/project/${id}/completed`);
    else if (key === 'disputes') router.push(`/project/${id}/disputes`);
    else if (key === 'materials') router.push(`/project/${id}/materials`);
    else if (key === 'plans') router.push(`/project/${id}/plans`);
    else if (key === 'journals') router.push(`/project/${id}/journals`);
  };

  const counters: Record<string, number | null> = {
    defects: p.defects_count ?? 0,
    planned: p.planned_count ?? 0,
    completed: p.completed_count ?? 0,
    disputes: p.disputes_count ?? 0,
    materials: p.materials_count ?? 0,
    plans: (p.floor_plans?.length) ?? 0,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} testID="project-back">
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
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
        {p.cover_image && (
          <Image source={{ uri: p.cover_image }} style={styles.cover} contentFit="cover" />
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
            <Text style={styles.sectionSmall}>Описание</Text>
            <Text style={styles.desc}>{p.description}</Text>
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

        <View style={styles.card}>
          <View style={styles.aiHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionSmall}>AI-отчёт по проекту</Text>
              <Text style={{ color: COLORS.muted, fontSize: FONT.sm, marginTop: 2 }}>Claude Sonnet 4.5</Text>
            </View>
            <Pressable testID="ai-generate-report" onPress={generateReport} style={styles.aiBtn} disabled={aiLoading}>
              {aiLoading ? <ActivityIndicator color="#fff" size="small" /> : (
                <>
                  <Ionicons name="sparkles" size={16} color="#fff" />
                  <Text style={styles.aiBtnText}>Сформировать</Text>
                </>
              )}
            </Pressable>
          </View>
          {aiReport ? <Text style={styles.aiReport}>{aiReport}</Text> : null}
        </View>
      </ScrollView>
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
  headerSub: { fontSize: FONT.sm, color: COLORS.muted },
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
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md, marginBottom: SPACING.sm },
  grid: { gap: SPACING.sm, marginBottom: SPACING.md },
  modCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border },
  modIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modTitle: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  modCount: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  aiHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  aiBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.brand,
    paddingHorizontal: SPACING.md, paddingVertical: 10, borderRadius: RADIUS.pill },
  aiBtnText: { color: '#fff', fontWeight: '700', fontSize: FONT.sm },
  aiReport: { fontSize: FONT.base, color: COLORS.onSurface, marginTop: SPACING.md, lineHeight: 22 },
});
