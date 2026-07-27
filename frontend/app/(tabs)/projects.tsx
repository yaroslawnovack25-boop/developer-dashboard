import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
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
    } catch (e) {
      console.log('projects load err', e);
    }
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Проекты</Text>
          <Text style={styles.headerSubtitle}>{items.length} активных</Text>
        </View>
        <Pressable
          testID="create-project-button"
          onPress={() => router.push('/project/create')}
          style={styles.headerBtn}
        >
          <Ionicons name="add" size={26} color="#fff" />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="folder-open-outline" size={56} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>Нет активных проектов</Text>
          <Text style={styles.emptySub}>Создайте свой первый проект</Text>
          <Pressable
            testID="empty-create-project-button"
            style={styles.emptyBtn}
            onPress={() => router.push('/project/create')}
          >
            <Text style={styles.emptyBtnText}>Создать проект</Text>
          </Pressable>
          <Pressable
            testID="seed-demo-button"
            style={[styles.emptyBtn, { backgroundColor: COLORS.brandSecondary, marginTop: 8 }]}
            onPress={seedDemo}
            disabled={seeding}
          >
            {seeding ? <ActivityIndicator color="#fff" /> : <Text style={styles.emptyBtnText}>Загрузить демо-проекты</Text>}
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`project-card-${item.id}`}
              onPress={() => router.push(`/project/${item.id}`)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              {item.cover_image ? (
                <Image source={{ uri: item.cover_image }} style={styles.cover} contentFit="cover" />
              ) : (
                <View style={[styles.cover, styles.coverPlaceholder]}>
                  <Ionicons name="business-outline" size={36} color={COLORS.muted} />
                </View>
              )}
              <View style={{ padding: SPACING.md }}>
                <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
                <View style={styles.row}>
                  <Ionicons name="location-outline" size={14} color={COLORS.muted} />
                  <Text style={styles.cardSub} numberOfLines={1}>{item.address}</Text>
                </View>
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
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.onSurface, letterSpacing: -0.5 },
  headerSubtitle: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  headerBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.brand,
    alignItems: 'center', justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptySub: { fontSize: FONT.base, color: COLORS.muted, marginTop: 4 },
  emptyBtn: {
    marginTop: SPACING.lg, backgroundColor: COLORS.brand, paddingHorizontal: SPACING.xl,
    paddingVertical: 12, borderRadius: RADIUS.md,
  },
  emptyBtnText: { color: '#fff', fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: COLORS.border,
  },
  cover: { width: '100%', height: 140 },
  coverPlaceholder: { backgroundColor: COLORS.surfaceTertiary, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  cardSub: { fontSize: FONT.sm, color: COLORS.muted, flex: 1 },
  stats: { flexDirection: 'row', marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.border },
  stat: { flex: 1, alignItems: 'center' },
  divider: { width: 1, backgroundColor: COLORS.border },
  statNum: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  statLabel: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
});
