import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DISPUTE_STATUSES } from '@/src/constants/modules';
import { MediaGrid, MediaPickerRow } from '@/src/components/MediaGrid';
import { pickImages, takePhoto, pickVideo } from '@/src/utils/media';
import { api } from '@/src/api/client';

export default function Disputes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', parties: '', amount: '', beneficiary_decision: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [resolveFor, setResolveFor] = useState<any | null>(null);
  const [resolveText, setResolveText] = useState('');
  const [benefFor, setBenefFor] = useState<any | null>(null);
  const [benefText, setBenefText] = useState('');

  const load = useCallback(async () => setItems(await api.get(`/disputes?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.title || !form.description) return;
    try {
      setSubmitting(true);
      await api.post('/disputes', { project_id: id, ...form, photos, videos });
      setModal(false); setForm({ title: '', description: '', parties: '', amount: '', beneficiary_decision: '' });
      setPhotos([]); setVideos([]);
      await load();
    } finally { setSubmitting(false); }
  };

  const removeMedia = async (d: any, kind: 'photo' | 'video', index: number) => {
    const arr = [...(kind === 'photo' ? (d.photos || []) : (d.videos || []))];
    arr.splice(index, 1);
    await api.patch(`/disputes/${d.id}`, kind === 'photo' ? { photos: arr } : { videos: arr });
    await load();
  };

  const saveBeneficiary = async () => {
    if (!benefFor) return;
    await api.patch(`/disputes/${benefFor.id}`, { beneficiary_decision: benefText });
    setBenefFor(null); setBenefText('');
    await load();
  };

  const changeStatus = async (did: string, status: string) => {
    await api.patch(`/disputes/${did}`, { status });
    await load();
  };

  const saveResolution = async () => {
    if (!resolveFor) return;
    await api.patch(`/disputes/${resolveFor.id}`, { resolution: resolveText, status: 'resolved' });
    setResolveFor(null); setResolveText('');
    await load();
  };

  return (
    <ScreenShell title="Спорные вопросы" subtitle={`${items.length} записей`} onAdd={() => setModal(true)} addLabel="Открыть">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}><Ionicons name="chatbubbles-outline" size={48} color={COLORS.muted} /><Text style={styles.emptyTitle}>Нет спорных вопросов</Text></View>
          ) : items.map((d) => {
            const st = DISPUTE_STATUSES.find(s => s.value === d.status) || DISPUTE_STATUSES[0];
            return (
              <View key={d.id} style={styles.card}>
                <View style={[styles.stChip, { backgroundColor: st.color + '22', borderColor: st.color }]}>
                  <Text style={{ color: st.color, fontWeight: '700', fontSize: 11 }}>{st.label}</Text>
                </View>
                <Text style={styles.title}>{d.title}</Text>
                <Text style={styles.desc}>{d.description}</Text>
                {d.parties ? <Text style={styles.meta}>Стороны: {d.parties}</Text> : null}
                {d.amount ? <Text style={[styles.meta, { color: COLORS.warning, fontWeight: '700' }]}>Сумма: {d.amount}</Text> : null}
                {d.resolution ? (
                  <View style={styles.resolveBox}>
                    <Text style={styles.resolveTitle}>Решение</Text>
                    <Text style={styles.resolveBody}>{d.resolution}</Text>
                  </View>
                ) : null}
                <Pressable
                  testID={`beneficiary-${d.id}`}
                  onPress={() => { setBenefFor(d); setBenefText(d.beneficiary_decision || ''); }}
                  style={styles.benefBox}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="ribbon-outline" size={16} color="#AF52DE" />
                    <Text style={styles.benefTitle}>Решение на Бенифициаре</Text>
                    <Ionicons name="pencil" size={12} color="#AF52DE" />
                  </View>
                  <Text style={styles.benefBody}>
                    {d.beneficiary_decision || 'Нажмите, чтобы указать позицию бенифициара'}
                  </Text>
                </Pressable>
                {(d.photos?.length > 0 || d.videos?.length > 0) && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={styles.mediaLabel}>Фото / видео</Text>
                    <MediaGrid
                      photos={d.photos || []} videos={d.videos || []}
                      onRemovePhoto={(i) => removeMedia(d, 'photo', i)}
                      onRemoveVideo={(i) => removeMedia(d, 'video', i)}
                      testIDPrefix={`dispute-${d.id}`}
                    />
                  </View>
                )}
                <View style={styles.actions}>
                  {DISPUTE_STATUSES.map((s) => (
                    <Pressable
                      key={s.value}
                      testID={`dispute-${d.id}-${s.value}`}
                      onPress={() => s.value === 'resolved' ? (setResolveFor(d), setResolveText(d.resolution || '')) : changeStatus(d.id, s.value)}
                      style={[styles.actBtn, { borderColor: s.color }, d.status === s.value && { backgroundColor: s.color }]}
                    >
                      <Text style={{ color: d.status === s.value ? '#fff' : s.color, fontWeight: '700', fontSize: 11 }}>{s.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Новый спорный вопрос</Text>
              <Pressable onPress={() => setModal(false)} testID="close-dispute-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Text style={styles.label}>Название</Text>
              <TextInput testID="dispute-title" style={styles.input} value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Описание</Text>
              <TextInput testID="dispute-desc" style={[styles.input, { height: 100, textAlignVertical: 'top' }]} value={form.description} onChangeText={(t) => setForm({ ...form, description: t })} multiline placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Стороны</Text>
              <TextInput testID="dispute-parties" style={styles.input} value={form.parties} onChangeText={(t) => setForm({ ...form, parties: t })} placeholder="Заказчик vs Ген.подрядчик" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Сумма (если есть)</Text>
              <TextInput testID="dispute-amount" style={styles.input} value={form.amount} onChangeText={(t) => setForm({ ...form, amount: t })} placeholder="150 000 руб." placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Решение на Бенифициаре</Text>
              <TextInput testID="dispute-beneficiary" style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={form.beneficiary_decision} onChangeText={(t) => setForm({ ...form, beneficiary_decision: t })} multiline placeholder="Позиция и решение бенифициара" placeholderTextColor={COLORS.muted} />

              <Text style={styles.label}>Фото / видео материалы</Text>
              <MediaPickerRow
                testIDPrefix="dispute"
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
                    testIDPrefix="dispute-new"
                  />
                </View>
              )}

              <Pressable testID="dispute-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Открыть спор</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!resolveFor} animationType="slide" transparent onRequestClose={() => setResolveFor(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Решение спора</Text>
              <Pressable onPress={() => setResolveFor(null)}><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <TextInput testID="dispute-resolution-input" style={[styles.input, { height: 160, textAlignVertical: 'top' }]} value={resolveText} onChangeText={setResolveText} multiline placeholder="Опишите принятое решение..." placeholderTextColor={COLORS.muted} />
            <Pressable testID="dispute-save-resolution" onPress={saveResolution} style={styles.primaryBtn}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить и закрыть</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal visible={!!benefFor} animationType="slide" transparent onRequestClose={() => setBenefFor(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Решение на Бенифициаре</Text>
              <Pressable onPress={() => setBenefFor(null)} testID="close-beneficiary-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <TextInput testID="beneficiary-textarea" style={[styles.input, { height: 200, textAlignVertical: 'top' }]} value={benefText} onChangeText={setBenefText} multiline placeholder="Позиция и решение бенифициара..." placeholderTextColor={COLORS.muted} />
            <Pressable testID="beneficiary-save" onPress={saveBeneficiary} style={styles.primaryBtn}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить</Text>
            </Pressable>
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
  stChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, borderWidth: 1, alignSelf: 'flex-start', marginBottom: 6 },
  title: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  desc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  meta: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 4 },
  resolveBox: { backgroundColor: COLORS.success + '18', padding: SPACING.sm, borderRadius: RADIUS.sm, marginTop: SPACING.sm },
  resolveTitle: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.success },
  resolveBody: { fontSize: FONT.sm, color: COLORS.onSurface, marginTop: 2 },
  benefBox: { backgroundColor: '#AF52DE18', padding: SPACING.sm, borderRadius: RADIUS.sm, marginTop: SPACING.sm, borderWidth: 1, borderColor: '#AF52DE55' },
  benefTitle: { fontSize: FONT.sm, fontWeight: '700', color: '#AF52DE', flex: 1 },
  benefBody: { fontSize: FONT.sm, color: COLORS.onSurface, marginTop: 4 },
  mediaLabel: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  actions: { flexDirection: 'row', gap: 6, marginTop: SPACING.sm, flexWrap: 'wrap' },
  actBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, borderWidth: 1.5 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
