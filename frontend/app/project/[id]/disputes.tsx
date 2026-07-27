import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { DISPUTE_STATUSES } from '@/src/constants/modules';
import { api } from '@/src/api/client';

export default function Disputes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', parties: '', amount: '' });
  const [submitting, setSubmitting] = useState(false);
  const [resolveFor, setResolveFor] = useState<any | null>(null);
  const [resolveText, setResolveText] = useState('');

  const load = useCallback(async () => setItems(await api.get(`/disputes?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.title || !form.description) return;
    try {
      setSubmitting(true);
      await api.post('/disputes', { project_id: id, ...form });
      setModal(false); setForm({ title: '', description: '', parties: '', amount: '' });
      await load();
    } finally { setSubmitting(false); }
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
