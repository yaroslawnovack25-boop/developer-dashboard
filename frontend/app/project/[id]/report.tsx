import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { WORKER_CATEGORIES, workerByValue } from '@/src/constants/workers';
import { MediaGrid, MediaPickerRow } from '@/src/components/MediaGrid';
import { pickImages, takePhoto, pickVideo } from '@/src/utils/media';
import { api } from '@/src/api/client';

type Equip = { name: string; count: number };
type WorkerLine = { category: string; count: number };

export default function DailyReport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [workers, setWorkers] = useState<WorkerLine[]>([{ category: 'monolith', count: 0 }]);
  const [weather, setWeather] = useState('');
  const [notes, setNotes] = useState('');
  const [equipment, setEquipment] = useState<Equip[]>([{ name: '', count: 0 }]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [crewPhotos, setCrewPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/daily-reports?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const totalPeople = workers.reduce((s, w) => s + (Number(w.count) || 0), 0);

  const submit = async () => {
    try {
      setSubmitting(true);
      const cleanW = workers.filter(w => Number(w.count) > 0).map(w => ({ category: w.category, count: Number(w.count) }));
      const cleanE = equipment.filter(e => e.name).map(e => ({ name: e.name, count: Number(e.count) || 0 }));
      await api.post('/daily-reports', {
        project_id: id, people_count: totalPeople,
        workers_by_category: cleanW, equipment: cleanE,
        weather, notes,
        photos, videos, crew_photos: crewPhotos,
      });
      setModal(false);
      setWorkers([{ category: 'monolith', count: 0 }]);
      setEquipment([{ name: '', count: 0 }]);
      setPhotos([]); setVideos([]); setCrewPhotos([]);
      setWeather(''); setNotes('');
      await load();
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenShell title="Отчёт по стройке" subtitle="Каждодневный ввод прораба" onAdd={() => setModal(true)} addLabel="Отметить">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={48} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>Нет ежедневных отчётов</Text>
              <Text style={styles.emptySub}>Прораб может отмечать людей и технику каждый день</Text>
            </View>
          ) : items.map((r) => {
            const totalEq = (r.equipment || []).reduce((a: number, e: any) => a + (e.count || 0), 0);
            return (
              <View key={r.id} style={styles.card}>
                <Text style={styles.dateText}>{new Date(r.date).toLocaleString('ru-RU')}</Text>
                <View style={styles.metricRow}>
                  <View style={styles.metric}>
                    <Ionicons name="people" size={22} color={COLORS.brand} />
                    <Text style={styles.metricNum}>{r.people_count}</Text>
                    <Text style={styles.metricLabel}>чел.</Text>
                  </View>
                  <View style={styles.metric}>
                    <Ionicons name="construct" size={22} color={COLORS.warning} />
                    <Text style={styles.metricNum}>{totalEq}</Text>
                    <Text style={styles.metricLabel}>ед. техники</Text>
                  </View>
                </View>

                {(r.workers_by_category || []).length > 0 && (
                  <View style={styles.subSection}>
                    <Text style={styles.subTitle}>По направлениям</Text>
                    <View style={{ gap: 4 }}>
                      {r.workers_by_category.map((w: any, i: number) => {
                        const info = workerByValue(w.category);
                        return (
                          <View key={i} style={styles.wRow}>
                            <View style={[styles.wIcon, { backgroundColor: (info?.color || COLORS.muted) + '22' }]}>
                              <Ionicons name={(info?.icon as any) || 'ellipse-outline'} size={16} color={info?.color || COLORS.muted} />
                            </View>
                            <Text style={styles.wLabel}>{info?.label || w.category}</Text>
                            <Text style={styles.wCount}>{w.count}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                )}

                {(r.equipment || []).length > 0 && (
                  <View style={styles.subSection}>
                    <Text style={styles.subTitle}>Техника</Text>
                    <View style={{ gap: 4 }}>
                      {r.equipment.map((e: any, i: number) => (
                        <View key={i} style={styles.eqRow}>
                          <Ionicons name="chevron-forward" size={14} color={COLORS.muted} />
                          <Text style={styles.eqName}>{e.name}</Text>
                          <Text style={styles.eqCount}>× {e.count}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {r.weather ? <Text style={styles.meta}>Погода: {r.weather}</Text> : null}
                {r.notes ? <Text style={styles.notes}>{r.notes}</Text> : null}
                {(r.photos?.length > 0 || r.videos?.length > 0) && (
                  <View style={styles.subSection}>
                    <Text style={styles.subTitle}>Фото-/видеофиксация</Text>
                    <MediaGrid photos={r.photos || []} videos={r.videos || []} testIDPrefix={`report-media-${r.id}`} />
                  </View>
                )}
                {(r.crew_photos?.length > 0) && (
                  <View style={styles.subSection}>
                    <Text style={styles.subTitle}>Бригады на смене</Text>
                    <MediaGrid photos={r.crew_photos || []} testIDPrefix={`report-crew-${r.id}`} />
                  </View>
                )}
                <Text style={styles.author}>{r.author_name}</Text>
              </View>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Каждодневный отчёт</Text>
              <Pressable onPress={() => setModal(false)} testID="close-report-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Люди по направлениям (всего: {totalPeople})</Text>
              {workers.map((w, i) => {
                const info = workerByValue(w.category);
                return (
                  <View key={i} style={styles.workerLine}>
                    <View style={styles.workerPickWrap}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
                        {WORKER_CATEGORIES.map((c) => (
                          <Pressable
                            key={c.value}
                            testID={`worker-cat-${i}-${c.value}`}
                            onPress={() => { const arr = [...workers]; arr[i].category = c.value; setWorkers(arr); }}
                            style={[styles.wChip, w.category === c.value && { backgroundColor: c.color, borderColor: c.color }]}
                          >
                            <Text style={[styles.wChipText, w.category === c.value && { color: '#fff' }]}>{c.label}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, alignItems: 'center' }}>
                      <View style={[styles.wIconLg, { backgroundColor: (info?.color || COLORS.muted) + '22' }]}>
                        <Ionicons name={(info?.icon as any) || 'people-outline'} size={20} color={info?.color || COLORS.muted} />
                      </View>
                      <TextInput
                        testID={`worker-count-${i}`}
                        style={[styles.input, { flex: 1 }]}
                        value={String(w.count || '')}
                        onChangeText={(t) => { const arr = [...workers]; arr[i].count = parseInt(t) || 0; setWorkers(arr); }}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={COLORS.muted}
                      />
                      {workers.length > 1 && (
                        <Pressable testID={`worker-remove-${i}`} onPress={() => setWorkers(workers.filter((_, idx) => idx !== i))} style={styles.rmBtn}>
                          <Ionicons name="close" size={20} color={COLORS.error} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
              <Pressable testID="worker-add" onPress={() => setWorkers([...workers, { category: 'general_labor', count: 0 }])} style={styles.addRowBtn}>
                <Ionicons name="add" size={18} color={COLORS.brand} />
                <Text style={{ color: COLORS.brand, fontWeight: '700' }}>Добавить направление</Text>
              </Pressable>

              <Text style={styles.label}>Техника на площадке</Text>
              {equipment.map((e, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                  <TextInput testID={`equip-name-${i}`} style={[styles.input, { flex: 2 }]} value={e.name} onChangeText={(t) => { const c = [...equipment]; c[i].name = t; setEquipment(c); }} placeholder="Кран" placeholderTextColor={COLORS.muted} />
                  <TextInput testID={`equip-count-${i}`} style={[styles.input, { flex: 1 }]} value={String(e.count || '')} onChangeText={(t) => { const c = [...equipment]; c[i].count = parseInt(t) || 0; setEquipment(c); }} keyboardType="numeric" placeholder="1" placeholderTextColor={COLORS.muted} />
                  {equipment.length > 1 && (
                    <Pressable onPress={() => setEquipment(equipment.filter((_, idx) => idx !== i))} style={styles.rmBtn} testID={`equip-remove-${i}`}>
                      <Ionicons name="close" size={20} color={COLORS.error} />
                    </Pressable>
                  )}
                </View>
              ))}
              <Pressable testID="equip-add" onPress={() => setEquipment([...equipment, { name: '', count: 0 }])} style={styles.addRowBtn}>
                <Ionicons name="add" size={18} color={COLORS.brand} />
                <Text style={{ color: COLORS.brand, fontWeight: '700' }}>Добавить технику</Text>
              </Pressable>

              <Text style={styles.label}>Погода</Text>
              <TextInput testID="report-weather" style={styles.input} value={weather} onChangeText={setWeather} placeholder="+5°C, солнечно" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Комментарий</Text>
              <TextInput testID="report-notes" style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline placeholderTextColor={COLORS.muted} />

              <Text style={styles.label}>Фото и видео стройки (за день)</Text>
              <MediaPickerRow
                testIDPrefix="report"
                onTakePhoto={async () => { const p = await takePhoto(); if (p) setPhotos((s) => [...s, p]); }}
                onAddPhoto={async () => { const ps = await pickImages(); if (ps.length) setPhotos((s) => [...s, ...ps]); }}
                onAddVideo={async () => { const v = await pickVideo(); if (v) setVideos((s) => [...s, v]); }}
              />
              {(photos.length > 0 || videos.length > 0) && (
                <View style={{ marginTop: 8 }}>
                  <MediaGrid
                    photos={photos} videos={videos}
                    onRemovePhoto={(i) => setPhotos((arr) => arr.filter((_, x) => x !== i))}
                    onRemoveVideo={(i) => setVideos((arr) => arr.filter((_, x) => x !== i))}
                    testIDPrefix="report-new"
                  />
                </View>
              )}

              <Text style={styles.label}>Фото бригад / рабочих, заступающих на смену</Text>
              <MediaPickerRow
                testIDPrefix="report-crew"
                onTakePhoto={async () => { const p = await takePhoto(); if (p) setCrewPhotos((s) => [...s, p]); }}
                onAddPhoto={async () => { const ps = await pickImages(); if (ps.length) setCrewPhotos((s) => [...s, ...ps]); }}
              />
              {crewPhotos.length > 0 && (
                <View style={{ marginTop: 8 }}>
                  <MediaGrid
                    photos={crewPhotos}
                    onRemovePhoto={(i) => setCrewPhotos((arr) => arr.filter((_, x) => x !== i))}
                    testIDPrefix="report-crew-new"
                  />
                </View>
              )}

              <Pressable testID="report-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  empty: { alignItems: 'center', padding: SPACING.xl, gap: 6 },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.sm },
  emptySub: { fontSize: FONT.base, color: COLORS.muted, textAlign: 'center' },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  dateText: { fontSize: FONT.sm, color: COLORS.muted },
  metricRow: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.sm },
  metric: { flex: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: SPACING.md, alignItems: 'center' },
  metricNum: { fontSize: 20, fontWeight: '800', color: COLORS.onSurface, marginTop: 4 },
  metricLabel: { fontSize: FONT.sm, color: COLORS.muted },
  subSection: { marginTop: SPACING.md, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border },
  subTitle: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  wRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  wIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  wIconLg: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wLabel: { flex: 1, fontSize: FONT.base, color: COLORS.onSurface },
  wCount: { fontSize: FONT.base, fontWeight: '700', color: COLORS.brand },
  eqRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eqName: { fontSize: FONT.sm, color: COLORS.onSurface, flex: 1 },
  eqCount: { fontSize: FONT.sm, color: COLORS.muted, fontWeight: '700' },
  meta: { fontSize: FONT.sm, color: COLORS.muted, marginTop: SPACING.sm },
  notes: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 4 },
  author: { fontSize: FONT.sm, color: COLORS.muted, marginTop: SPACING.sm, fontStyle: 'italic' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '92%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  workerLine: { padding: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, marginBottom: 6, borderWidth: 1, borderColor: COLORS.border },
  workerPickWrap: {},
  wChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, flexShrink: 0 },
  wChipText: { fontSize: FONT.sm, color: COLORS.onSurface, fontWeight: '600' },
  rmBtn: { width: 44, alignItems: 'center', justifyContent: 'center' },
  addRowBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.brandTertiary, marginTop: 4 },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
