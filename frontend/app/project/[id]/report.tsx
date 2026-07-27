import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { api } from '@/src/api/client';

type Equip = { name: string; count: number };

export default function DailyReport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [people, setPeople] = useState('');
  const [weather, setWeather] = useState('');
  const [notes, setNotes] = useState('');
  const [equipment, setEquipment] = useState<Equip[]>([{ name: '', count: 0 }]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => setItems(await api.get(`/daily-reports?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const submit = async () => {
    try {
      setSubmitting(true);
      const cleanEq = equipment.filter(e => e.name).map(e => ({ name: e.name, count: Number(e.count) || 0 }));
      await api.post('/daily-reports', {
        project_id: id, people_count: parseInt(people) || 0,
        equipment: cleanEq, weather, notes, photos: [],
      });
      setModal(false); setPeople(''); setWeather(''); setNotes(''); setEquipment([{ name: '', count: 0 }]);
      await load();
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenShell title="Отчёт по стройке" subtitle="Ежедневная сводка" onAdd={() => setModal(true)} addLabel="Отметить">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}><Ionicons name="people-outline" size={48} color={COLORS.muted} /><Text style={styles.emptyTitle}>Нет отчётов</Text></View>
          ) : items.map((r) => (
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
                  <Text style={styles.metricNum}>{(r.equipment || []).reduce((a: number, e: any) => a + (e.count || 0), 0)}</Text>
                  <Text style={styles.metricLabel}>ед. техники</Text>
                </View>
              </View>
              {(r.equipment || []).length > 0 && (
                <View style={{ marginTop: SPACING.sm, gap: 4 }}>
                  {r.equipment.map((e: any, i: number) => (
                    <View key={i} style={styles.eqRow}>
                      <Ionicons name="chevron-forward" size={14} color={COLORS.muted} />
                      <Text style={styles.eqName}>{e.name}</Text>
                      <Text style={styles.eqCount}>× {e.count}</Text>
                    </View>
                  ))}
                </View>
              )}
              {r.weather ? <Text style={styles.meta}>Погода: {r.weather}</Text> : null}
              {r.notes ? <Text style={styles.notes}>{r.notes}</Text> : null}
              <Text style={styles.author}>{r.author_name}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Ежедневная сводка</Text>
              <Pressable onPress={() => setModal(false)} testID="close-report-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Text style={styles.label}>Людей на площадке</Text>
              <TextInput testID="report-people" style={styles.input} value={people} onChangeText={setPeople} keyboardType="numeric" placeholder="42" placeholderTextColor={COLORS.muted} />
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
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  dateText: { fontSize: FONT.sm, color: COLORS.muted },
  metricRow: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.sm },
  metric: { flex: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: SPACING.md, alignItems: 'center' },
  metricNum: { fontSize: 20, fontWeight: '800', color: COLORS.onSurface, marginTop: 4 },
  metricLabel: { fontSize: FONT.sm, color: COLORS.muted },
  eqRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eqName: { fontSize: FONT.sm, color: COLORS.onSurface, flex: 1 },
  eqCount: { fontSize: FONT.sm, color: COLORS.muted, fontWeight: '700' },
  meta: { fontSize: FONT.sm, color: COLORS.muted, marginTop: SPACING.sm },
  notes: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 4 },
  author: { fontSize: FONT.sm, color: COLORS.muted, marginTop: SPACING.sm, fontStyle: 'italic' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  rmBtn: { width: 44, alignItems: 'center', justifyContent: 'center' },
  addRowBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.brandTertiary, marginTop: 4 },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
