import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { PLAN_PERIODS } from '@/src/constants/modules';
import { api } from '@/src/api/client';

const STATUS_OPTIONS = [
  { value: 'planned', label: 'Запланировано', color: COLORS.info },
  { value: 'in_progress', label: 'В работе', color: COLORS.warning },
  { value: 'done', label: 'Выполнено', color: COLORS.success },
];

export default function PlannedWorks() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [period, setPeriod] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', period: 'week', start_date: '', end_date: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const q = period ? `&period=${period}` : '';
    setItems(await api.get(`/planned-works?project_id=${id}${q}`));
  }, [id, period]);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })();
  }, [load]));

  const submit = async () => {
    if (!form.title || !form.start_date || !form.end_date) return;
    try {
      setSubmitting(true);
      await api.post('/planned-works', { project_id: id, ...form });
      setModal(false); setForm({ title: '', description: '', period: 'week', start_date: '', end_date: '' });
      await load();
    } finally { setSubmitting(false); }
  };

  const changeStatus = async (pwid: string, status: string) => {
    await api.patch(`/planned-works/${pwid}`, { status });
    await load();
  };

  return (
    <ScreenShell title="Плановые работы" subtitle={`${items.length} задач`} onAdd={() => setModal(true)} addLabel="Добавить">
      <View style={styles.chipsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.sm, alignItems: 'center', height: '100%' }}>
          {[{ value: null as any, label: 'Все' }, ...PLAN_PERIODS].map((f) => {
            const active = period === f.value;
            return (
              <Pressable key={String(f.value)} testID={`period-${f.value || 'all'}`} onPress={() => setPeriod(f.value)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && { color: '#fff' }]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="calendar-outline" size={48} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>Нет плановых работ</Text>
            </View>
          ) : items.map((w) => {
            const st = STATUS_OPTIONS.find(s => s.value === w.status) || STATUS_OPTIONS[0];
            const per = PLAN_PERIODS.find(p => p.value === w.period);
            return (
              <View key={w.id} style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: 4 }}>
                  <View style={[styles.periodChip, { backgroundColor: st.color + '22' }]}>
                    <Text style={{ color: st.color, fontWeight: '700', fontSize: 11 }}>{st.label}</Text>
                  </View>
                  <View style={styles.periodChip}>
                    <Text style={{ color: COLORS.onSurfaceTertiary, fontWeight: '600', fontSize: 11 }}>{per?.label}</Text>
                  </View>
                </View>
                <Text style={styles.title}>{w.title}</Text>
                {w.description ? <Text style={styles.desc}>{w.description}</Text> : null}
                <View style={styles.dateRow}>
                  <Ionicons name="calendar-outline" size={14} color={COLORS.muted} />
                  <Text style={styles.meta}>
                    {new Date(w.start_date).toLocaleDateString('ru-RU')} — {new Date(w.end_date).toLocaleDateString('ru-RU')}
                  </Text>
                </View>
                <View style={styles.actions}>
                  {STATUS_OPTIONS.map((s) => (
                    <Pressable
                      key={s.value}
                      testID={`pw-${w.id}-${s.value}`}
                      onPress={() => changeStatus(w.id, s.value)}
                      style={[styles.actBtn, { borderColor: s.color }, w.status === s.value && { backgroundColor: s.color }]}
                    >
                      <Text style={{ color: w.status === s.value ? '#fff' : s.color, fontWeight: '700', fontSize: 11 }}>{s.label}</Text>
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
              <Text style={styles.modalTitle}>Новая плановая задача</Text>
              <Pressable onPress={() => setModal(false)} testID="close-plan-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Text style={styles.label}>Название</Text>
              <TextInput testID="plan-title" style={styles.input} value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="Устройство фундамента" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Описание</Text>
              <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={form.description} onChangeText={(t) => setForm({ ...form, description: t })} multiline placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Период</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {PLAN_PERIODS.map((p) => (
                  <Pressable key={p.value} testID={`plan-period-${p.value}`} onPress={() => setForm({ ...form, period: p.value })}
                    style={[styles.pChip, form.period === p.value && styles.pChipActive]}>
                    <Text style={[{ color: COLORS.onSurface, fontWeight: '600' }, form.period === p.value && { color: '#fff' }]}>{p.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.label}>Начало (ГГГГ-ММ-ДД)</Text>
              <TextInput testID="plan-start" style={styles.input} value={form.start_date} onChangeText={(t) => setForm({ ...form, start_date: t })} placeholder="2026-03-01" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Окончание (ГГГГ-ММ-ДД)</Text>
              <TextInput testID="plan-end" style={styles.input} value={form.end_date} onChangeText={(t) => setForm({ ...form, end_date: t })} placeholder="2026-03-08" placeholderTextColor={COLORS.muted} />
              <Pressable testID="plan-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Создать</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  chipsRow: { height: 56, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  chip: { height: 36, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  emptyBox: { alignItems: 'center', padding: SPACING.xl, gap: 6 },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.sm },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  periodChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceTertiary },
  title: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface, marginTop: 4 },
  desc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: SPACING.sm },
  meta: { fontSize: FONT.sm, color: COLORS.muted },
  actions: { flexDirection: 'row', gap: 6, marginTop: SPACING.sm, flexWrap: 'wrap' },
  actBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, borderWidth: 1.5 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  pChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary },
  pChipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  primaryBtn: { marginTop: SPACING.xl, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
