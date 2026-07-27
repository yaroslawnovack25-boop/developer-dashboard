import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { MATERIAL_STATUSES } from '@/src/constants/modules';
import { api } from '@/src/api/client';

export default function Materials() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', quantity: '', unit: 'шт', supplier: '', expected_date: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/materials?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.name || !form.quantity) return;
    try {
      setSubmitting(true);
      await api.post('/materials', { project_id: id, ...form, quantity: parseFloat(form.quantity) || 0 });
      setModal(false); setForm({ name: '', quantity: '', unit: 'шт', supplier: '', expected_date: '', notes: '' });
      await load();
    } finally { setSubmitting(false); }
  };

  const changeStatus = async (mid: string, status: string) => {
    const upd: any = { status };
    if (status === 'delivered') upd.actual_date = new Date().toISOString();
    await api.patch(`/materials/${mid}`, upd);
    await load();
  };

  return (
    <ScreenShell title="Поставки материала" subtitle={`${items.length} позиций`} onAdd={() => setModal(true)} addLabel="Добавить">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}><Ionicons name="cube-outline" size={48} color={COLORS.muted} /><Text style={styles.emptyTitle}>Нет поставок</Text></View>
          ) : items.map((m) => {
            const st = MATERIAL_STATUSES.find(s => s.value === m.status) || MATERIAL_STATUSES[0];
            return (
              <View key={m.id} style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: 4 }}>
                  <View style={[styles.stChip, { backgroundColor: st.color + '22', borderColor: st.color }]}>
                    <Text style={{ color: st.color, fontWeight: '700', fontSize: 11 }}>{st.label}</Text>
                  </View>
                </View>
                <Text style={styles.title}>{m.name}</Text>
                <View style={styles.row}>
                  <View style={styles.metric}>
                    <Text style={styles.metricLabel}>Количество</Text>
                    <Text style={styles.metricValue}>{m.quantity} {m.unit}</Text>
                  </View>
                  {m.supplier ? (
                    <View style={styles.metric}>
                      <Text style={styles.metricLabel}>Поставщик</Text>
                      <Text style={styles.metricValue}>{m.supplier}</Text>
                    </View>
                  ) : null}
                </View>
                {m.expected_date && (
                  <Text style={styles.meta}>Ожидание: {new Date(m.expected_date).toLocaleDateString('ru-RU')}</Text>
                )}
                {m.actual_date && (
                  <Text style={[styles.meta, { color: COLORS.success, fontWeight: '700' }]}>Доставлено: {new Date(m.actual_date).toLocaleDateString('ru-RU')}</Text>
                )}
                {m.notes ? <Text style={styles.notes}>{m.notes}</Text> : null}
                <View style={styles.actions}>
                  {MATERIAL_STATUSES.map((s) => (
                    <Pressable
                      key={s.value}
                      testID={`material-${m.id}-${s.value}`}
                      onPress={() => changeStatus(m.id, s.value)}
                      style={[styles.actBtn, { borderColor: s.color }, m.status === s.value && { backgroundColor: s.color }]}
                    >
                      <Text style={{ color: m.status === s.value ? '#fff' : s.color, fontWeight: '700', fontSize: 11 }}>{s.label}</Text>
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
              <Text style={styles.modalTitle}>Поставка материала</Text>
              <Pressable onPress={() => setModal(false)} testID="close-material-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Text style={styles.label}>Наименование</Text>
              <TextInput testID="material-name" style={styles.input} value={form.name} onChangeText={(t) => setForm({ ...form, name: t })} placeholder="Бетон B25" placeholderTextColor={COLORS.muted} />
              <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.label}>Количество</Text>
                  <TextInput testID="material-quantity" style={styles.input} value={form.quantity} onChangeText={(t) => setForm({ ...form, quantity: t })} keyboardType="numeric" placeholderTextColor={COLORS.muted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Ед.</Text>
                  <TextInput testID="material-unit" style={styles.input} value={form.unit} onChangeText={(t) => setForm({ ...form, unit: t })} placeholderTextColor={COLORS.muted} />
                </View>
              </View>
              <Text style={styles.label}>Поставщик</Text>
              <TextInput testID="material-supplier" style={styles.input} value={form.supplier} onChangeText={(t) => setForm({ ...form, supplier: t })} placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Ожидаемая дата (ГГГГ-ММ-ДД)</Text>
              <TextInput testID="material-date" style={styles.input} value={form.expected_date} onChangeText={(t) => setForm({ ...form, expected_date: t })} placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Примечания</Text>
              <TextInput style={[styles.input, { height: 60, textAlignVertical: 'top' }]} value={form.notes} onChangeText={(t) => setForm({ ...form, notes: t })} multiline placeholderTextColor={COLORS.muted} />
              <Pressable testID="material-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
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
  stChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, borderWidth: 1 },
  title: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  row: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.sm },
  metric: { flex: 1 },
  metricLabel: { fontSize: FONT.sm, color: COLORS.muted },
  metricValue: { fontSize: FONT.base, color: COLORS.onSurface, fontWeight: '700', marginTop: 2 },
  meta: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 4 },
  notes: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 4 },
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
