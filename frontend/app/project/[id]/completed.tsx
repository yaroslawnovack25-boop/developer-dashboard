import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { MediaGrid, MediaPickerRow } from '@/src/components/MediaGrid';
import { pickImages, takePhoto, pickVideo } from '@/src/utils/media';
import { api } from '@/src/api/client';

export default function Completed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', volume: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/completed-works?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.title) return;
    try {
      setSubmitting(true);
      await api.post('/completed-works', { project_id: id, ...form, photos, videos });
      setModal(false); setForm({ title: '', description: '', volume: '' }); setPhotos([]); setVideos([]);
      await load();
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenShell title="Выполненные работы" subtitle={`${items.length} записей`} onAdd={() => setModal(true)} addLabel="Добавить">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}><Ionicons name="checkmark-done-outline" size={48} color={COLORS.muted} /><Text style={styles.emptyTitle}>Нет записей</Text></View>
          ) : items.map((w) => (
            <View key={w.id} style={styles.card}>
              <View style={{ flexDirection: 'row', gap: SPACING.sm, alignItems: 'center', marginBottom: 4 }}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.title}>{w.title}</Text>
              </View>
              {w.volume ? <Text style={styles.volume}>Объём: {w.volume}</Text> : null}
              {w.description ? <Text style={styles.desc}>{w.description}</Text> : null}
              {w.photos?.length > 0 || w.videos?.length > 0 ? (
                <View style={{ marginTop: 8 }}>
                  <MediaGrid photos={w.photos || []} videos={w.videos || []} testIDPrefix={`cw-${w.id}`} />
                </View>
              ) : null}
              <View style={styles.metaRow}>
                <Text style={styles.meta}>{w.author_name}</Text>
                <Text style={styles.meta}>{new Date(w.date).toLocaleDateString('ru-RU')}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Выполненная работа</Text>
              <Pressable onPress={() => setModal(false)} testID="close-completed-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Text style={styles.label}>Название</Text>
              <TextInput testID="completed-title" style={styles.input} value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Объём (м³, м², т и т.д.)</Text>
              <TextInput testID="completed-volume" style={styles.input} value={form.volume} onChangeText={(t) => setForm({ ...form, volume: t })} placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Описание</Text>
              <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={form.description} onChangeText={(t) => setForm({ ...form, description: t })} multiline placeholderTextColor={COLORS.muted} />

              <Text style={styles.label}>Фото и видео</Text>
              <MediaPickerRow
                testIDPrefix="completed"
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
                    testIDPrefix="completed-new"
                  />
                </View>
              )}

              <Pressable testID="completed-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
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
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface, flex: 1 },
  volume: { fontSize: FONT.sm, color: COLORS.brand, fontWeight: '700' },
  desc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.sm },
  meta: { fontSize: FONT.sm, color: COLORS.muted },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  photoBtn: { flexDirection: 'row', gap: 6, backgroundColor: COLORS.brandSecondary, paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.md },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
