import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { PRIORITIES, roleByValue } from '@/src/constants/roles';
import { api } from '@/src/api/client';
import { readFileAsBase64 } from '@/src/utils/file';

export default function CreateDefect() {
  const { project_id } = useLocalSearchParams<{ project_id: string }>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState('medium');
  const [photos, setPhotos] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');
  const [sanction, setSanction] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; mime: string; base64: string }[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [assignee, setAssignee] = useState<string | null>(null);
  const [assigneeModal, setAssigneeModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { (async () => setUsers(await api.get('/users').catch(() => [])))(); }, []);

  const pickImage = async (fromCamera = false) => {
    setErr(null);
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setErr('Разрешение не предоставлено'); return; }
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.5 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5 });
    if (!res.canceled && res.assets?.[0]) setPhotos((p) => [...p, `data:image/jpeg;base64,${res.assets[0].base64}`]);
  };

  const pickFile = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyToCacheDirectory: true,
      });
      if (!r.canceled && r.assets?.[0]) {
        const a = r.assets[0];
        const b64 = await readFileAsBase64(a.uri);
        setAttachments((prev) => [...prev, { name: a.name, mime: a.mimeType || 'application/octet-stream', base64: b64 }]);
      }
    } catch (e: any) {
      setErr('Файл: ' + e.message);
    }
  };

  const analyzeAI = async () => {
    if (photos.length === 0) { setErr('Добавьте фото для AI-анализа'); return; }
    try {
      setAiLoading(true); setAiAnalysis(null); setErr(null);
      const res = await api.post('/ai/analyze-defect', { photo_base64: photos[0], description });
      setAiAnalysis(res.analysis);
    } catch (e: any) { setErr('AI: ' + e.message); }
    finally { setAiLoading(false); }
  };

  const submit = async () => {
    setErr(null);
    if (!title || !description) { setErr('Заполните название и описание'); return; }
    try {
      setLoading(true);
      const finalDesc = aiAnalysis ? `${description}\n\n— AI-анализ —\n${aiAnalysis}` : description;
      const d = await api.post('/defects', {
        project_id, title, description: finalDesc, location, priority, photos,
        assignee_id: assignee, deadline: deadline ? new Date(deadline).toISOString() : null,
        sanction, attachments,
      });
      router.replace(`/defect/${d.id}`);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  const selectedUser = users.find(u => u.id === assignee);

  const fileIcon = (mime: string) => {
    if (mime.includes('pdf')) return { name: 'document-text', color: '#FF3B30' };
    if (mime.includes('word') || mime.includes('document')) return { name: 'document', color: '#0A84FF' };
    if (mime.includes('sheet') || mime.includes('excel')) return { name: 'grid', color: '#34C759' };
    return { name: 'document-outline', color: COLORS.muted };
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} testID="defect-create-back">
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Новое замечание</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <View style={styles.photoRow}>
            <Pressable testID="camera-button" onPress={() => pickImage(true)} style={styles.photoBtn}>
              <Ionicons name="camera" size={22} color="#fff" />
              <Text style={styles.photoBtnText}>Камера</Text>
            </Pressable>
            <Pressable testID="gallery-button" onPress={() => pickImage(false)} style={[styles.photoBtn, { backgroundColor: COLORS.brandSecondary }]}>
              <Ionicons name="images" size={22} color="#fff" />
              <Text style={styles.photoBtnText}>Галерея</Text>
            </Pressable>
          </View>

          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: SPACING.md }} contentContainerStyle={{ gap: SPACING.sm }}>
              {photos.map((p, i) => (
                <View key={i} style={{ position: 'relative' }}>
                  <Image source={{ uri: p }} style={{ width: 90, height: 90, borderRadius: RADIUS.md }} contentFit="cover" />
                  <Pressable onPress={() => setPhotos((arr) => arr.filter((_, idx) => idx !== i))} style={styles.removePhoto}>
                    <Ionicons name="close" size={16} color="#fff" />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}

          <Pressable testID="ai-analyze-button" disabled={photos.length === 0 || aiLoading} onPress={analyzeAI} style={[styles.aiBtn, (photos.length === 0 || aiLoading) && { opacity: 0.6 }]}>
            {aiLoading ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="sparkles" size={18} color="#fff" />}
            <Text style={styles.aiBtnText}>Анализ AI (Claude Sonnet 4.5)</Text>
          </Pressable>

          {aiAnalysis ? (
            <View style={styles.aiCard}>
              <Text style={styles.aiCardTitle}>AI-анализ</Text>
              <Text style={styles.aiCardBody}>{aiAnalysis}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Название</Text>
          <TextInput testID="defect-title-input" style={styles.input} value={title} onChangeText={setTitle} placeholder="Например: Трещина на стене" placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Описание</Text>
          <TextInput testID="defect-description-input" style={[styles.input, { height: 100, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} multiline placeholder="Опишите нарушение..." placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Место (этаж, помещение)</Text>
          <TextInput testID="defect-location-input" style={styles.input} value={location} onChangeText={setLocation} placeholder="3 этаж, кв. 42" placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Приоритет</Text>
          <View style={styles.chipsRow}>
            {PRIORITIES.map((p) => {
              const active = priority === p.value;
              return (
                <Pressable key={p.value} testID={`priority-${p.value}`} onPress={() => setPriority(p.value)}
                  style={[styles.priorityChip, { borderColor: p.color }, active && { backgroundColor: p.color }]}>
                  <Text style={[{ color: p.color, fontWeight: '700' }, active && { color: '#fff' }]}>{p.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Срок устранения (ГГГГ-ММ-ДД)</Text>
          <TextInput testID="defect-deadline-input" style={styles.input} value={deadline} onChangeText={setDeadline} placeholder="2026-06-15" placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Ответственный</Text>
          <Pressable testID="assignee-picker" onPress={() => setAssigneeModal(true)} style={styles.assigneePicker}>
            <View style={{ flex: 1 }}>
              {selectedUser ? (
                <>
                  <Text style={styles.assigneeName}>{selectedUser.full_name}</Text>
                  <Text style={styles.assigneeSub}>{roleByValue(selectedUser.role)?.label}</Text>
                </>
              ) : (
                <Text style={{ color: COLORS.muted, fontSize: FONT.base }}>Выбрать ответственного</Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </Pressable>

          <Text style={styles.label}>Санкции при неустранении</Text>
          <TextInput
            testID="defect-sanction-input"
            style={[styles.input, { height: 100, textAlignVertical: 'top', borderColor: COLORS.warning }]}
            value={sanction} onChangeText={setSanction} multiline
            placeholder="Например: штраф 50 000 руб. по п. 5.3 договора, приостановка работ..."
            placeholderTextColor={COLORS.muted}
          />

          <Text style={styles.label}>Вложения (PDF, Word, Excel)</Text>
          <Pressable testID="attach-file-button" onPress={pickFile} style={styles.fileBtn}>
            <Ionicons name="attach" size={20} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700' }}>Прикрепить файл</Text>
          </Pressable>
          {attachments.map((a, i) => {
            const ic = fileIcon(a.mime);
            return (
              <View key={i} style={styles.fileRow}>
                <Ionicons name={ic.name as any} size={22} color={ic.color} />
                <Text style={styles.fileName} numberOfLines={1}>{a.name}</Text>
                <Pressable onPress={() => setAttachments((arr) => arr.filter((_, idx) => idx !== i))} testID={`file-remove-${i}`}>
                  <Ionicons name="close-circle" size={20} color={COLORS.error} />
                </Pressable>
              </View>
            );
          })}

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <Pressable testID="defect-submit" disabled={loading} onPress={submit} style={[styles.primaryBtn, loading && { opacity: 0.7 }]}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Создать замечание</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={assigneeModal} animationType="slide" transparent onRequestClose={() => setAssigneeModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Ответственный</Text>
              <Pressable onPress={() => setAssigneeModal(false)} testID="close-assignee-modal"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Pressable testID="assignee-none" onPress={() => { setAssignee(null); setAssigneeModal(false); }} style={[styles.assigneeRow, !assignee && styles.assigneeRowActive]}>
                <Text style={{ color: COLORS.onSurface }}>Не назначен</Text>
              </Pressable>
              {users.map((u) => (
                <Pressable key={u.id} testID={`assignee-${u.id}`} onPress={() => { setAssignee(u.id); setAssigneeModal(false); }} style={[styles.assigneeRow, assignee === u.id && styles.assigneeRowActive]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.onSurface, fontWeight: '700' }}>{u.full_name}</Text>
                    <Text style={{ color: COLORS.muted, fontSize: FONT.sm }}>{roleByValue(u.role)?.label} · {u.email}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  photoRow: { flexDirection: 'row', gap: SPACING.sm },
  photoBtn: { flex: 1, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  photoBtnText: { color: '#fff', fontWeight: '700' },
  removePhoto: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.error, alignItems: 'center', justifyContent: 'center' },
  aiBtn: { marginTop: SPACING.md, backgroundColor: '#7C3AED', borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  aiBtnText: { color: '#fff', fontWeight: '700', fontSize: FONT.base },
  aiCard: { backgroundColor: '#7C3AED11', borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: '#7C3AED55', marginTop: SPACING.md },
  aiCardTitle: { fontSize: FONT.base, fontWeight: '700', color: '#7C3AED' },
  aiCardBody: { fontSize: FONT.base, color: COLORS.onSurface, marginTop: 4, lineHeight: 20 },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.lg, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 14, fontSize: FONT.lg, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  priorityChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.pill, borderWidth: 1.5 },
  assigneePicker: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  assigneeName: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  assigneeSub: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  fileBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.brandSecondary, paddingVertical: 12, borderRadius: RADIUS.md },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.sm, marginTop: 6, borderWidth: 1, borderColor: COLORS.border },
  fileName: { flex: 1, color: COLORS.onSurface, fontSize: FONT.sm },
  err: { color: COLORS.error, marginTop: SPACING.md, fontSize: FONT.sm },
  primaryBtn: { marginTop: SPACING.xl, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 16, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: FONT.lg, fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '80%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  assigneeRow: { padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginTop: 6, flexDirection: 'row', alignItems: 'center' },
  assigneeRowActive: { borderColor: COLORS.brand, borderWidth: 2 },
});
