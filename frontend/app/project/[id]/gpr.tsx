import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';

import { ScreenShell } from '@/src/components/ScreenShell';
import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { readFileAsBase64 } from '@/src/utils/file';
import { api } from '@/src/api/client';

const fileIcon = (mime: string) => {
  if (mime?.includes('pdf')) return { name: 'document-text', color: '#FF3B30' };
  if (mime?.includes('sheet') || mime?.includes('excel')) return { name: 'grid', color: '#34C759' };
  return { name: 'document-outline', color: COLORS.muted };
};

export default function GPR() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<{ name: string; mime: string; base64: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => setItems(await api.get(`/gpr?project_id=${id}`)), [id]);
  useFocusEffect(useCallback(() => { (async () => { setLoading(true); try { await load(); } catch {} setLoading(false); })(); }, [load]));

  const pickFile = async () => {
    setErr(null);
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyToCacheDirectory: true,
      });
      if (!r.canceled && r.assets?.[0]) {
        const a = r.assets[0];
        const b64 = await readFileAsBase64(a.uri);
        setFile({ name: a.name, mime: a.mimeType || 'application/pdf', base64: b64 });
        if (!name) setName(a.name);
      }
    } catch (e: any) { setErr('Файл: ' + e.message); }
  };

  const submit = async () => {
    if (!name || !file) { setErr('Выберите файл и укажите название'); return; }
    try {
      setSubmitting(true); setErr(null);
      await api.post('/gpr', { project_id: id, name, description, file_base64: file.base64, mime: file.mime });
      setModal(false); setName(''); setDescription(''); setFile(null);
      await load();
    } catch (e: any) { setErr(e.message); }
    finally { setSubmitting(false); }
  };

  const remove = async (gid: string) => {
    await api.del(`/gpr/${gid}`);
    await load();
  };

  return (
    <ScreenShell title="ГПР" subtitle="График производства работ" onAdd={() => setModal(true)} addLabel="Файл">
      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.brand} /></View> : (
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.sm }}>
          {items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="stats-chart-outline" size={56} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>Нет файлов ГПР</Text>
              <Text style={styles.emptySub}>Загрузите график производства работ в формате PDF или Excel</Text>
            </View>
          ) : items.map((g) => {
            const ic = fileIcon(g.mime);
            return (
              <View key={g.id} style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.md }}>
                  <View style={styles.iconBox}>
                    <Ionicons name={ic.name as any} size={28} color={ic.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name} numberOfLines={2}>{g.name}</Text>
                    <Text style={styles.meta}>{g.mime?.includes('pdf') ? 'PDF' : 'Excel'} · {g.author_name}</Text>
                    <Text style={styles.meta}>{new Date(g.created_at).toLocaleDateString('ru-RU')}</Text>
                    {g.description ? <Text style={styles.desc} numberOfLines={2}>{g.description}</Text> : null}
                  </View>
                  <Pressable testID={`gpr-remove-${g.id}`} onPress={() => remove(g.id)}>
                    <Ionicons name="trash-outline" size={22} color={COLORS.error} />
                  </Pressable>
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
              <Text style={styles.modalTitle}>Загрузить ГПР</Text>
              <Pressable onPress={() => setModal(false)} testID="close-gpr-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>

            <Pressable testID="gpr-pick-file" onPress={pickFile} style={styles.picker}>
              {file ? (
                <View style={{ alignItems: 'center' }}>
                  <Ionicons name={fileIcon(file.mime).name as any} size={44} color={fileIcon(file.mime).color} />
                  <Text style={styles.pickedName} numberOfLines={2}>{file.name}</Text>
                  <Text style={styles.replaceHint}>Тап для замены</Text>
                </View>
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <Ionicons name="cloud-upload-outline" size={44} color={COLORS.muted} />
                  <Text style={{ color: COLORS.onSurface, marginTop: 6, fontWeight: '700' }}>Выбрать PDF или Excel файл</Text>
                  <Text style={{ color: COLORS.muted, marginTop: 2, fontSize: FONT.sm }}>PDF, XLSX, XLS</Text>
                </View>
              )}
            </Pressable>

            <Text style={styles.label}>Название</Text>
            <TextInput testID="gpr-name" style={styles.input} value={name} onChangeText={setName} placeholder="ГПР на 3 квартал 2026" placeholderTextColor={COLORS.muted} />

            <Text style={styles.label}>Описание (необязательно)</Text>
            <TextInput style={[styles.input, { height: 70, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} multiline placeholderTextColor={COLORS.muted} />

            {err ? <Text style={styles.err}>{err}</Text> : null}

            <Pressable testID="gpr-submit" disabled={submitting} onPress={submit} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Загрузить</Text>}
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
  emptySub: { fontSize: FONT.base, color: COLORS.muted, textAlign: 'center', marginTop: 4 },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  iconBox: { width: 54, height: 54, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  meta: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  desc: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 4 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '90%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  picker: { minHeight: 140, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceTertiary, borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', padding: SPACING.lg },
  pickedName: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface, marginTop: 6, textAlign: 'center' },
  replaceHint: { fontSize: FONT.sm, color: COLORS.brand, marginTop: 4 },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  err: { color: COLORS.error, marginTop: SPACING.sm, fontSize: FONT.sm },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
