import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { PROJECT_IMAGES, PROJECT_ACCENT, SKY_BRAND } from '@/src/constants/workers';
import { api } from '@/src/api/client';

type Project = {
  id: string; name: string; address: string; description: string;
  cover_image?: string; defects_count?: number; open_defects_count?: number;
};

export default function Projects() {
  const [items, setItems] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/projects');
      setItems(data || []);
    } catch (e) { console.log('projects load err', e); }
  }, []);

  const seedDemo = async () => {
    try { setSeeding(true); await api.post('/seed/demo'); await load(); }
    catch (e) { console.log('seed err', e); }
    finally { setSeeding(false); }
  };

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); await load(); setLoading(false); })();
  }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const cover = (p: Project) => p.cover_image || PROJECT_IMAGES[p.name];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.brandHeader}>
        <View style={styles.brandRow}>
          <View style={styles.brandLogo}>
            <Ionicons name="business" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle} testID="brand-title">SkyGroup Development</Text>
            <Text style={styles.brandSub}>Строительный контроль · Крым</Text>
          </View>
        </View>
      </View>

      <View style={styles.subHeader}>
        <View>
          <Text style={styles.subTitle}>Проекты</Text>
          <Text style={styles.subCount}>{items.length} активных</Text>
        </View>
        <Pressable testID="create-project-button" onPress={() => router.push('/project/create')} style={styles.addBtn}>
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={SKY_BRAND} /></View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="folder-open-outline" size={56} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>Нет проектов</Text>
          <Text style={styles.emptySub}>Создайте свой первый проект или загрузите демо</Text>
          <Pressable testID="empty-create-project-button" style={styles.emptyBtn} onPress={() => router.push('/project/create')}>
            <Text style={styles.emptyBtnText}>Создать проект</Text>
          </Pressable>
          <Pressable testID="seed-demo-button" style={[styles.emptyBtn, { backgroundColor: COLORS.brandSecondary, marginTop: 8 }]} onPress={seedDemo} disabled={seeding}>
            {seeding ? <ActivityIndicator color="#fff" /> : <Text style={styles.emptyBtnText}>Загрузить демо-проекты SkyGroup</Text>}
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => {
            const accent = PROJECT_ACCENT[item.name] || COLORS.brand;
            const uri = cover(item);
            return (
              <Pressable testID={`project-card-${item.id}`} onPress={() => router.push(`/project/${item.id}`)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
                {uri ? (
                  <Image source={{ uri }} style={styles.cover} contentFit="cover" />
                ) : (
                  <View style={[styles.cover, { backgroundColor: accent + '22', alignItems: 'center', justifyContent: 'center' }]}>
                    <Ionicons name="business-outline" size={36} color={accent} />
                  </View>
                )}
                <View style={[styles.accentStrip, { backgroundColor: accent }]} />
                <View style={{ padding: SPACING.md }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.row}>
                    <Ionicons name="location-outline" size={14} color={COLORS.muted} />
                    <Text style={styles.cardSub} numberOfLines={1}>{item.address}</Text>
                  </View>
                  {item.description ? (
                    <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
                  ) : null}
                  <View style={styles.stats}>
                    <View style={styles.stat}>
                      <Text style={styles.statNum}>{item.defects_count ?? 0}</Text>
                      <Text style={styles.statLabel}>Замечаний</Text>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.stat}>
                      <Text style={[styles.statNum, { color: COLORS.error }]}>{item.open_defects_count ?? 0}</Text>
                      <Text style={styles.statLabel}>Открытых</Text>
                    </View>
                  </View>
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
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  brandLogo: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  brandTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  brandSub: { color: 'rgba(255,255,255,0.75)', fontSize: FONT.sm, marginTop: 2 },

  subHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  subTitle: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface },
  subCount: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: SKY_BRAND, alignItems: 'center', justifyContent: 'center' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptySub: { fontSize: FONT.base, color: COLORS.muted, marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: SPACING.lg, backgroundColor: SKY_BRAND, paddingHorizontal: SPACING.xl, paddingVertical: 12, borderRadius: RADIUS.md },
  emptyBtnText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.lg, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  cover: { width: '100%', height: 160 },
  accentStrip: { height: 4, width: '100%' },
  cardTitle: { fontSize: FONT.xl, fontWeight: '800', color: COLORS.onSurface, letterSpacing: -0.3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  cardSub: { fontSize: FONT.sm, color: COLORS.muted, flex: 1 },
  cardDesc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: SPACING.sm, lineHeight: 18 },
  stats: { flexDirection: 'row', marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.border },
  stat: { flex: 1, alignItems: 'center' },
  divider: { width: 1, backgroundColor: COLORS.border },
  statNum: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  statLabel: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
});
