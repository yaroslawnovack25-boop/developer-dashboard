import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform, LayoutChangeEvent, GestureResponderEvent } from 'react-native';
import { useLocalSearchParams, useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { api } from '@/src/api/client';

export default function Plans() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [project, setProject] = useState<any>(null);
  const [defects, setDefects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePlanIdx, setActivePlanIdx] = useState(0);
  const [imgLayout, setImgLayout] = useState({ w: 1, h: 1 });
  const [addModal, setAddModal] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planImage, setPlanImage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [markerModal, setMarkerModal] = useState<{ x: number; y: number } | null>(null);
  const [markerNote, setMarkerNote] = useState('');
  const [markerDefectId, setMarkerDefectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, ds] = await Promise.all([api.get(`/projects/${id}`), api.get(`/defects?project_id=${id}`)]);
    setProject(p); setDefects(ds);
    if (activePlanIdx >= (p.floor_plans?.length || 0)) setActivePlanIdx(0);
  }, [id, activePlanIdx]);

  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const pickPlanImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.6 });
    if (!r.canceled && r.assets?.[0]) setPlanImage(`data:image/jpeg;base64,${r.assets[0].base64}`);
  };

  const submitPlan = async () => {
    if (!planName || !planImage) return;
    try {
      setSubmitting(true);
      await api.post(`/projects/${id}/floor-plans`, { name: planName, image_base64: planImage });
      setAddModal(false); setPlanName(''); setPlanImage(null);
      await load();
    } finally { setSubmitting(false); }
  };

  const activePlan = project?.floor_plans?.[activePlanIdx];

  const onImagePress = (e: GestureResponderEvent) => {
    if (!activePlan) return;
    const { locationX, locationY } = e.nativeEvent;
    const x = Math.max(0, Math.min(1, locationX / imgLayout.w));
    const y = Math.max(0, Math.min(1, locationY / imgLayout.h));
    setMarkerModal({ x, y });
    setMarkerDefectId(null);
    setMarkerNote('');
  };

  const saveMarker = async () => {
    if (!markerModal || !activePlan) return;
    await api.post(`/projects/${id}/floor-plans/${activePlan.id}/markers`, {
      x: markerModal.x, y: markerModal.y, defect_id: markerDefectId, note: markerNote,
    });
    setMarkerModal(null);
    await load();
  };

  const deleteMarker = async (mid: string) => {
    if (!activePlan) return;
    await api.del(`/projects/${id}/floor-plans/${activePlan.id}/markers/${mid}`);
    await load();
  };

  return (
    <ScreenShell title="Исходные данные" subtitle="Планы этажей" onAdd={() => setAddModal(true)} addLabel="План">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <View style={{ flex: 1 }}>
          {project?.floor_plans?.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabRow} contentContainerStyle={{ gap: SPACING.sm, paddingHorizontal: SPACING.lg, alignItems: 'center', height: '100%' }}>
              {project.floor_plans.map((fp: any, i: number) => (
                <Pressable key={fp.id} testID={`plan-tab-${i}`} onPress={() => setActivePlanIdx(i)} style={[styles.chip, activePlanIdx === i && styles.chipActive]}>
                  <Text style={[styles.chipText, activePlanIdx === i && { color: '#fff' }]}>{fp.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {activePlan ? (
            <ScrollView contentContainerStyle={{ padding: SPACING.lg }}>
              <Text style={styles.hint}>Нажмите на план, чтобы поставить метку замечания</Text>
              <Pressable testID="plan-canvas" onPress={onImagePress} style={styles.canvasWrap}
                onLayout={(e: LayoutChangeEvent) => setImgLayout({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
                <Image source={{ uri: activePlan.image_base64 }} style={styles.canvasImg} contentFit="contain" />
                {(activePlan.markers || []).map((m: any) => (
                  <Pressable
                    key={m.id}
                    testID={`marker-${m.id}`}
                    onPress={() => deleteMarker(m.id)}
                    style={[styles.marker, { left: m.x * imgLayout.w - 14, top: m.y * imgLayout.h - 14 }]}
                  >
                    <Ionicons name="location" size={28} color={COLORS.error} />
                  </Pressable>
                ))}
              </Pressable>
              <Text style={styles.hint}>Меток: {(activePlan.markers || []).length} · тап на метку — удалить</Text>
              {(activePlan.markers || []).map((m: any) => {
                const d = defects.find((x) => x.id === m.defect_id);
                return (
                  <View key={m.id} style={styles.markerRow}>
                    <Ionicons name="location" size={18} color={COLORS.error} />
                    <View style={{ flex: 1 }}>
                      {d ? (
                        <Pressable onPress={() => router.push(`/defect/${d.id}`)}>
                          <Text style={styles.markerLink}>{d.title}</Text>
                        </Pressable>
                      ) : (
                        <Text style={styles.markerNote}>{m.note || 'Без замечания'}</Text>
                      )}
                      <Text style={{ fontSize: FONT.sm, color: COLORS.muted }}>{m.author_name}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="layers-outline" size={56} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>Нет планов этажей</Text>
              <Pressable testID="empty-add-plan" onPress={() => setAddModal(true)} style={styles.emptyBtn}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Загрузить план</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Add plan */}
      <Modal visible={addModal} animationType="slide" transparent onRequestClose={() => setAddModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Новый план</Text>
              <Pressable onPress={() => setAddModal(false)} testID="close-plan-modal-x"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <Text style={styles.label}>Название (этаж/секция)</Text>
            <TextInput testID="plan-name-input" style={styles.input} value={planName} onChangeText={setPlanName} placeholder="3 этаж, секция А" placeholderTextColor={COLORS.muted} />
            <Pressable testID="plan-pick-image" onPress={pickPlanImage} style={styles.picker}>
              {planImage ? <Image source={{ uri: planImage }} style={{ width: '100%', height: '100%' }} contentFit="contain" /> :
                <View style={{ alignItems: 'center' }}>
                  <Ionicons name="image-outline" size={36} color={COLORS.muted} />
                  <Text style={{ color: COLORS.muted, marginTop: 4 }}>Выбрать изображение плана</Text>
                </View>}
            </Pressable>
            <Pressable testID="plan-submit" disabled={submitting || !planName || !planImage} onPress={submitPlan} style={[styles.primaryBtn, (submitting || !planName || !planImage) && { opacity: 0.5 }]}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Загрузить</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add marker */}
      <Modal visible={!!markerModal} animationType="slide" transparent onRequestClose={() => setMarkerModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Метка на плане</Text>
              <Pressable onPress={() => setMarkerModal(null)} testID="close-marker-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <Text style={styles.label}>Заметка</Text>
            <TextInput testID="marker-note-input" style={styles.input} value={markerNote} onChangeText={setMarkerNote} placeholder="Например: угол трещины" placeholderTextColor={COLORS.muted} />
            <Text style={styles.label}>Связать с замечанием (необязательно)</Text>
            <ScrollView style={{ maxHeight: 240 }}>
              <Pressable testID="marker-defect-none" onPress={() => setMarkerDefectId(null)} style={[styles.assigneeRow, !markerDefectId && styles.assigneeRowActive]}>
                <Text style={{ color: COLORS.onSurface }}>Без привязки</Text>
              </Pressable>
              {defects.map((d) => (
                <Pressable key={d.id} testID={`marker-defect-${d.id}`} onPress={() => setMarkerDefectId(d.id)} style={[styles.assigneeRow, markerDefectId === d.id && styles.assigneeRowActive]}>
                  <Text style={{ color: COLORS.onSurface, flex: 1 }} numberOfLines={1}>{d.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable testID="marker-save" onPress={saveMarker} style={styles.primaryBtn}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить метку</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  tabRow: { height: 56, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surfaceSecondary, flexGrow: 0 },
  chip: { height: 36, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { color: COLORS.onSurface, fontWeight: '600', fontSize: FONT.sm },
  hint: { fontSize: FONT.sm, color: COLORS.muted, marginBottom: SPACING.sm, textAlign: 'center' },
  canvasWrap: { width: '100%', aspectRatio: 1, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border, position: 'relative' },
  canvasImg: { width: '100%', height: '100%' },
  marker: { position: 'absolute', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  markerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.sm, marginTop: 6, borderWidth: 1, borderColor: COLORS.border },
  markerLink: { fontSize: FONT.base, color: COLORS.brand, fontWeight: '700', textDecorationLine: 'underline' },
  markerNote: { fontSize: FONT.base, color: COLORS.onSurface },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: 6 },
  emptyTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.sm },
  emptyBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, paddingHorizontal: SPACING.xl, paddingVertical: 12, borderRadius: RADIUS.md },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '92%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  picker: { height: 160, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceTertiary, borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginTop: SPACING.md },
  assigneeRow: { padding: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginTop: 4 },
  assigneeRowActive: { borderColor: COLORS.brand, borderWidth: 2 },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
