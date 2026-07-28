import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { MATERIAL_STATUSES } from '@/src/constants/modules';
import { pickImages } from '@/src/utils/media';
import { readFileAsBase64 } from '@/src/utils/file';
import * as DocumentPicker from 'expo-document-picker';
import { api } from '@/src/api/client';

export default function Materials() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', quantity: '', unit: 'шт', supplier: '', expected_date: '', notes: '', responsible_client: '' });
  const [attachments, setAttachments] = useState<{ name: string; mime: string; base64: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/materials?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    if (!form.name || !form.quantity) return;
    try {
      setSubmitting(true);
      await api.post('/materials', { project_id: id, ...form, quantity: parseFloat(form.quantity) || 0, attachments });
      setModal(false);
      setForm({ name: '', quantity: '', unit: 'шт', supplier: '', expected_date: '', notes: '', responsible_client: '' });
      setAttachments([]);
      await load();
    } finally { setSubmitting(false); }
  };

  const pickAttachment = async (asImage: boolean) => {
    try {
      if (asImage) {
        const imgs = await pickImages();
        setAttachments((s) => [...s, ...imgs.map((b, i) => ({ name: `photo-${Date.now()}-${i}.jpg`, mime: 'image/jpeg', base64: b.split(',')[1] || '' }))]);
        return;
      }
      const r = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
      });
      if (!r.canceled && r.assets?.[0]) {
        const a = r.assets[0];
        const b64 = await readFileAsBase64(a.uri);
        setAttachments((s) => [...s, { name: a.name, mime: a.mimeType || 'application/octet-stream', base64: b64 }]);
      }
    } catch {}
  };

  const removeMaterialAttachment = async (m: any, idx: number) => {
    const arr = [...(m.attachments || [])];
    arr.splice(idx, 1);
    await api.patch(`/materials/${m.id}`, { attachments: arr });
    await load();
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
                {m.responsible_client ? (
                  <View style={styles.respBox}>
                    <Ionicons name="person" size={14} color={COLORS.brand} />
                    <Text style={styles.respText}>Ответственный (Заказчик): <Text style={{ fontWeight: '700' }}>{m.responsible_client}</Text></Text>
                  </View>
                ) : null}
                {(m.attachments?.length || 0) > 0 && (
                  <View style={{ marginTop: SPACING.sm, gap: 4 }}>
                    <Text style={styles.attTitle}>Документы качества ({m.attachments.length})</Text>
                    {m.attachments.map((a: any, i: number) => (
                      <View key={i} style={styles.attRow}>
                        <Ionicons name={a.mime?.includes('image') ? 'image-outline' : 'document-text-outline'} size={16} color={COLORS.brand} />
                        <Text style={styles.attName} numberOfLines={1}>{a.name}</Text>
                        <Pressable testID={`material-${m.id}-att-remove-${i}`} onPress={() => removeMaterialAttachment(m, i)}>
                          <Ionicons name="close-circle" size={18} color={COLORS.error} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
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

              <Text style={styles.label}>Ответственный со стороны Заказчика (ФИО)</Text>
              <TextInput
                testID="material-responsible"
                style={styles.input}
                value={form.responsible_client}
                onChangeText={(t) => setForm({ ...form, responsible_client: t })}
                placeholder="Иванов Иван Иванович"
                placeholderTextColor={COLORS.muted}
              />

              <Text style={styles.label}>Паспорта / документы качества</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable testID="material-attach-photo" onPress={() => pickAttachment(true)} style={styles.attachBtn}>
                  <Ionicons name="images" size={16} color="#fff" />
                  <Text style={styles.attachBtnText}>Фото</Text>
                </Pressable>
                <Pressable testID="material-attach-doc" onPress={() => pickAttachment(false)} style={[styles.attachBtn, { backgroundColor: COLORS.brandSecondary }]}>
                  <Ionicons name="document-attach" size={16} color="#fff" />
                  <Text style={styles.attachBtnText}>Документ</Text>
                </Pressable>
              </View>
              {attachments.map((a, i) => (
                <View key={i} style={styles.attRow}>
                  <Ionicons name={a.mime.includes('image') ? 'image-outline' : 'document-text-outline'} size={16} color={COLORS.brand} />
                  <Text style={styles.attName} numberOfLines={1}>{a.name}</Text>
                  <Pressable testID={`material-att-remove-${i}`} onPress={() => setAttachments((arr) => arr.filter((_, x) => x !== i))}>
                    <Ionicons name="close-circle" size={18} color={COLORS.error} />
                  </Pressable>
                </View>
              ))}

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
  respBox: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.brand + '11', borderRadius: RADIUS.sm },
  respText: { fontSize: FONT.sm, color: COLORS.onSurface },
  attTitle: { fontSize: FONT.sm, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  attRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, marginTop: 6, borderWidth: 1, borderColor: COLORS.border },
  attName: { flex: 1, fontSize: FONT.sm, color: COLORS.onSurface },
  attachBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: COLORS.brand, paddingVertical: 10, borderRadius: RADIUS.md },
  attachBtnText: { color: '#fff', fontWeight: '700', fontSize: FONT.sm },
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
