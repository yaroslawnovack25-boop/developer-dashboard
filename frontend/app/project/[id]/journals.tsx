import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { RoleBadge } from '@/src/components/Chips';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { JOURNAL_TYPES } from '@/src/constants/modules';
import { MediaGrid, MediaPickerRow } from '@/src/components/MediaGrid';
import { pickImages, takePhoto, pickVideo } from '@/src/utils/media';
import { api } from '@/src/api/client';

export default function Journals() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [type, setType] = useState<string>(JOURNAL_TYPES[0].value);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', body: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [scans, setScans] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/journals?project_id=${id}&journal_type=${type}`)), [id, type]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.title || !form.body) return;
    try {
      setSubmitting(true);
      await api.post('/journals', { project_id: id, journal_type: type, title: form.title, body: form.body, photos, videos, scan_photos: scans });
      setModal(false); setForm({ title: '', body: '' });
      setPhotos([]); setVideos([]); setScans([]);
      await load();
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenShell title="Журналы" subtitle={`${items.length} записей`} onAdd={() => setModal(true)} addLabel="Запись">
      <View style={styles.chipsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}>
          {JOURNAL_TYPES.map((j) => {
            const active = type === j.value;
            return (
              <Pressable key={j.value} testID={`journal-type-${j.value}`} onPress={() => setType(j.value)}
                style={[styles.chip, active && { backgroundColor: j.color, borderColor: j.color }]}>
                <Text style={[styles.chipText, active && { color: '#fff' }]}>{j.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}><Ionicons name="book-outline" size={48} color={COLORS.muted} /><Text style={styles.emptyTitle}>Нет записей в журнале</Text></View>
          ) : items.map((j) => (
            <View key={j.id} style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm }}>
                <RoleBadge role={j.author_role} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.author}>{j.author_name}</Text>
                  <Text style={styles.dateText}>{new Date(j.entry_date).toLocaleString('ru-RU')}</Text>
                </View>
              </View>
              <Text style={styles.title}>{j.title}</Text>
              <Text style={styles.body}>{j.body}</Text>
              {(j.photos?.length > 0 || j.videos?.length > 0) && (
                <View style={{ marginTop: SPACING.sm }}>
                  <Text style={styles.subLabel}>Фото и видео</Text>
                  <MediaGrid photos={j.photos || []} videos={j.videos || []} testIDPrefix={`journal-media-${j.id}`} />
                </View>
              )}
              {(j.scan_photos?.length || 0) > 0 && (
                <View style={{ marginTop: SPACING.sm }}>
                  <Text style={styles.subLabel}>Сканы записей журнала</Text>
                  <MediaGrid photos={j.scan_photos} testIDPrefix={`journal-scans-${j.id}`} />
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Новая запись</Text>
              <Pressable onPress={() => setModal(false)} testID="close-journal-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <Text style={styles.subtle}>Тип: {JOURNAL_TYPES.find(j => j.value === type)?.label}</Text>
            <Text style={styles.label}>Заголовок</Text>
            <TextInput testID="journal-title" style={styles.input} value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholderTextColor={COLORS.muted} />
            <Text style={styles.label}>Содержание</Text>
            <TextInput testID="journal-body" style={[styles.input, { height: 140, textAlignVertical: 'top' }]} value={form.body} onChangeText={(t) => setForm({ ...form, body: t })} multiline placeholderTextColor={COLORS.muted} />

            <Text style={styles.label}>Фото / видео замечаний</Text>
            <MediaPickerRow
              testIDPrefix="journal"
              onTakePhoto={async () => { const p = await takePhoto(); if (p) setPhotos((s) => [...s, p]); }}
              onAddPhoto={async () => { const ps = await pickImages(); if (ps.length) setPhotos((s) => [...s, ...ps]); }}
              onAddVideo={async () => { const v = await pickVideo(); if (v) setVideos((s) => [...s, v]); }}
            />
            {(photos.length > 0 || videos.length > 0) && (
              <View style={{ marginTop: 8 }}>
                <MediaGrid photos={photos} videos={videos}
                  onRemovePhoto={(i) => setPhotos((arr) => arr.filter((_, x) => x !== i))}
                  onRemoveVideo={(i) => setVideos((arr) => arr.filter((_, x) => x !== i))}
                  testIDPrefix="journal-new" />
              </View>
            )}

            <Text style={styles.label}>Сканы записей журнала</Text>
            <MediaPickerRow
              testIDPrefix="journal-scan"
              onTakePhoto={async () => { const p = await takePhoto(); if (p) setScans((s) => [...s, p]); }}
              onAddPhoto={async () => { const ps = await pickImages(); if (ps.length) setScans((s) => [...s, ...ps]); }}
            />
            {scans.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <MediaGrid photos={scans}
                  onRemovePhoto={(i) => setScans((arr) => arr.filter((_, x) => x !== i))}
                  testIDPrefix="journal-scan-new" />
              </View>
            )}

            <Pressable testID="journal-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  chipsRow: { height: 56, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chip: { height: 36, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  empty: { alignItems: 'center', padding: SPACING.xl, gap: 6 },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.sm },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  author: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  dateText: { fontSize: FONT.sm, color: COLORS.muted },
  title: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: 4 },
  body: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 4, lineHeight: 20 },
  subLabel: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  subtle: { fontSize: FONT.sm, color: COLORS.muted, marginBottom: 4 },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
