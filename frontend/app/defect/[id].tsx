import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl, TextInput, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { RoleBadge, StatusChip } from '@/src/components/Chips';
import { DEFECT_STATUSES, statusByValue, priorityByValue, roleByValue } from '@/src/constants/roles';
import { api } from '@/src/api/client';
import { readFileAsBase64 } from '@/src/utils/file';

export default function DefectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [assigneeModal, setAssigneeModal] = useState(false);
  const [sanctionModal, setSanctionModal] = useState(false);
  const [sanctionEdit, setSanctionEdit] = useState('');

  const load = useCallback(async () => {
    const data = await api.get(`/defects/${id}`);
    setD(data);
    setSanctionEdit(data.sanction || '');
  }, [id]);

  const loadUsers = useCallback(async () => { setUsers(await api.get('/users').catch(() => [])); }, []);

  useFocusEffect(useCallback(() => {
    (async () => { setLoading(true); try { await load(); await loadUsers(); } catch {} setLoading(false); })();
  }, [load, loadUsers]));

  const changeStatus = async (status: string) => {
    try { setBusy(true); await api.patch(`/defects/${id}`, { status }); await load(); }
    finally { setBusy(false); }
  };

  const sendComment = async () => {
    if (!comment.trim()) return;
    await api.post(`/defects/${id}/comments`, { text: comment.trim() });
    setComment('');
    await load();
  };

  const assign = async (uid: string | null) => {
    await api.patch(`/defects/${id}`, { assignee_id: uid });
    setAssigneeModal(false);
    await load();
  };

  const saveSanction = async () => {
    await api.patch(`/defects/${id}`, { sanction: sanctionEdit });
    setSanctionModal(false);
    await load();
  };

  const pickFile = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (!r.canceled && r.assets?.[0]) {
        const a = r.assets[0];
        const b64 = await readFileAsBase64(a.uri);
        await api.post(`/defects/${id}/attachments`, { name: a.name, mime: a.mimeType || 'application/octet-stream', base64: b64 });
        await load();
      }
    } catch (e) { console.log('file err', e); }
  };

  const removeFile = async (aid: string) => {
    await api.del(`/defects/${id}/attachments/${aid}`);
    await load();
  };

  if (loading || !d) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={COLORS.brand} />
        </View>
      </SafeAreaView>
    );
  }

  const st = statusByValue(d.status);
  const pr = priorityByValue(d.priority);
  const overdue = d.deadline && new Date(d.deadline) < new Date() && d.status !== 'closed';

  const fileIcon = (mime: string) => {
    if (mime?.includes('pdf')) return { name: 'document-text', color: '#FF3B30' };
    if (mime?.includes('word') || mime?.includes('document')) return { name: 'document', color: '#0A84FF' };
    if (mime?.includes('sheet') || mime?.includes('excel')) return { name: 'grid', color: '#34C759' };
    if (mime?.includes('image') || mime?.includes('jpeg') || mime?.includes('jpg') || mime?.includes('png')) return { name: 'image', color: '#AF52DE' };
    return { name: 'document-outline', color: COLORS.muted };
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} testID="defect-back">
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>Замечание</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={80}>
        <ScrollView
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } }} />}
        >
          {d.photos?.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACING.sm }}>
              {d.photos.map((p: string, i: number) => (
                <Image key={i} source={{ uri: p }} style={styles.photo} contentFit="cover" />
              ))}
            </ScrollView>
          )}

          <View style={{ flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md }}>
            <StatusChip color={st.color} label={st.label} />
            <View style={[styles.prBadge, { backgroundColor: pr.color + '22' }]}>
              <Text style={{ color: pr.color, fontSize: 12, fontWeight: '700' }}>{pr.label}</Text>
            </View>
          </View>

          <Text style={styles.title}>{d.title}</Text>
          <Text style={styles.desc}>{d.description}</Text>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Информация</Text>
            <MetaRow icon="location-outline" label="Место" value={d.location || '—'} />
            <MetaRow icon="calendar-outline" label="Дата фиксации" value={d.fixation_date ? new Date(d.fixation_date).toLocaleDateString('ru-RU') : '—'} />
            <MetaRow icon="time-outline" label="Срок устранения" value={d.deadline ? new Date(d.deadline).toLocaleDateString('ru-RU') : 'Не задан'} valueColor={overdue ? COLORS.error : undefined} />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Автор</Text>
            <View style={styles.personRow}>
              <RoleBadge role={d.author_role} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.personName}>{d.author_name}</Text>
                <Text style={styles.personSub}>{new Date(d.created_at).toLocaleString('ru-RU')}</Text>
              </View>
            </View>
          </View>

          {/* Assignee - clickable */}
          <Pressable testID="assignee-edit" onPress={() => setAssigneeModal(true)} style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
              <Text style={[styles.sectionTitle, { flex: 1 }]}>Ответственный</Text>
              <Ionicons name="pencil" size={16} color={COLORS.brand} />
            </View>
            <View style={styles.personRow}>
              <RoleBadge role={null} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.personName}>{d.assignee_name || 'Нажмите, чтобы назначить'}</Text>
                {d.assignee_name ? <Text style={styles.personSub}>Тап — сменить</Text> : null}
              </View>
            </View>
          </Pressable>

          {/* Sanction - clickable */}
          <Pressable testID="sanction-edit" onPress={() => setSanctionModal(true)} style={[styles.card, { borderColor: COLORS.warning, borderWidth: 1.5 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
              <Ionicons name="alert-circle" size={18} color={COLORS.warning} />
              <Text style={[styles.sectionTitle, { flex: 1, color: COLORS.warning }]}>Санкции при неустранении</Text>
              <Ionicons name="pencil" size={16} color={COLORS.warning} />
            </View>
            <Text style={[styles.desc, { marginTop: SPACING.sm }]}>
              {d.sanction || 'Санкции не указаны. Нажмите, чтобы добавить.'}
            </Text>
          </Pressable>

          {/* Attachments */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
              <Text style={[styles.sectionTitle, { flex: 1 }]}>Вложения ({(d.attachments || []).length})</Text>
              <Pressable testID="attach-file" onPress={pickFile} style={styles.smallBtn}>
                <Ionicons name="attach" size={16} color="#fff" />
                <Text style={styles.smallBtnText}>Файл</Text>
              </Pressable>
            </View>
            {(d.attachments || []).length === 0 ? (
              <Text style={[styles.desc, { marginTop: 6 }]}>Нет вложений</Text>
            ) : (d.attachments || []).map((a: any) => {
              const ic = fileIcon(a.mime);
              return (
                <View key={a.id} style={styles.fileRow}>
                  <Ionicons name={ic.name as any} size={22} color={ic.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fileName} numberOfLines={1}>{a.name}</Text>
                    <Text style={styles.fileMeta}>{a.uploaded_by}</Text>
                  </View>
                  <Pressable onPress={() => removeFile(a.id)} testID={`file-remove-${a.id}`}>
                    <Ionicons name="trash-outline" size={20} color={COLORS.error} />
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* Status change */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Изменить статус</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.md }}>
              {DEFECT_STATUSES.map((s) => (
                <Pressable key={s.value} testID={`change-status-${s.value}`}
                  disabled={busy || d.status === s.value}
                  onPress={() => changeStatus(s.value)}
                  style={[styles.statusBtn, { borderColor: s.color }, d.status === s.value && { backgroundColor: s.color }]}
                >
                  <Text style={{ color: d.status === s.value ? '#fff' : s.color, fontWeight: '700' }}>{s.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Comments */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Комментарии ({(d.comments || []).length})</Text>
            {(d.comments || []).length === 0 ? (
              <Text style={[styles.desc, { marginTop: 6 }]}>Пока нет комментариев</Text>
            ) : (d.comments || []).map((c: any) => (
              <View key={c.id} style={styles.commentRow}>
                <RoleBadge role={c.author_role} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.commentAuthor}>{c.author_name}</Text>
                  <Text style={styles.commentDate}>{new Date(c.created_at).toLocaleString('ru-RU')}</Text>
                  <Text style={styles.commentText}>{c.text}</Text>
                </View>
              </View>
            ))}
            <View style={styles.commentInputRow}>
              <TextInput testID="comment-input" style={[styles.input, { flex: 1 }]} value={comment} onChangeText={setComment} placeholder="Написать комментарий..." placeholderTextColor={COLORS.muted} multiline />
              <Pressable testID="comment-send" onPress={sendComment} style={styles.sendBtn}>
                <Ionicons name="send" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>

          {d.history?.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>История</Text>
              <View style={{ marginTop: SPACING.sm, gap: 6 }}>
                {d.history.slice().reverse().map((h: any, i: number) => (
                  <View key={i} style={styles.historyRow}>
                    <View style={styles.historyDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.onSurface, fontSize: FONT.base }}>
                        {h.action === 'created' ? 'Создано' : h.action === 'status_changed' ? `Статус: ${statusByValue(h.status).label}` : h.action === 'assignee_changed' ? 'Смена ответственного' : h.action === 'sanction_updated' ? 'Обновлены санкции' : h.action}
                      </Text>
                      <Text style={{ color: COLORS.muted, fontSize: FONT.sm }}>{h.by} • {new Date(h.at).toLocaleString('ru-RU')}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Assignee modal */}
      <Modal visible={assigneeModal} animationType="slide" transparent onRequestClose={() => setAssigneeModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Назначить ответственного</Text>
              <Pressable onPress={() => setAssigneeModal(false)} testID="close-assignee"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Pressable testID="assign-none" onPress={() => assign(null)} style={styles.assigneeRow}>
                <Text style={{ color: COLORS.onSurface }}>Снять назначение</Text>
              </Pressable>
              {users.map((u) => (
                <Pressable key={u.id} testID={`assign-${u.id}`} onPress={() => assign(u.id)} style={[styles.assigneeRow, d.assignee_id === u.id && styles.assigneeRowActive]}>
                  <RoleBadge role={u.role} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.onSurface, fontWeight: '700' }}>{u.full_name}</Text>
                    <Text style={{ color: COLORS.muted, fontSize: FONT.sm }}>{roleByValue(u.role)?.label}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Sanction modal */}
      <Modal visible={sanctionModal} animationType="slide" transparent onRequestClose={() => setSanctionModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Санкции при неустранении</Text>
              <Pressable onPress={() => setSanctionModal(false)} testID="close-sanction"><Ionicons name="close" size={24} color={COLORS.onSurface} /></Pressable>
            </View>
            <TextInput
              testID="sanction-textarea"
              style={[styles.input, { height: 200, textAlignVertical: 'top' }]}
              value={sanctionEdit} onChangeText={setSanctionEdit} multiline
              placeholder="Штраф, приостановка работ, пени и др."
              placeholderTextColor={COLORS.muted}
            />
            <Pressable testID="sanction-save" onPress={saveSanction} style={styles.primaryBtn}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: FONT.lg }}>Сохранить</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function MetaRow({ icon, label, value, valueColor }: any) {
  return (
    <View style={styles.metaRow}>
      <Ionicons name={icon} size={18} color={COLORS.muted} />
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, valueColor && { color: valueColor, fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, flex: 1, textAlign: 'center' },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 240, height: 200, borderRadius: RADIUS.md },
  prBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill },
  title: { fontSize: FONT.xxl, fontWeight: '800', color: COLORS.onSurface, marginTop: SPACING.md },
  desc: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: SPACING.sm, lineHeight: 22 },
  card: { backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, marginTop: SPACING.md },
  sectionTitle: { fontSize: FONT.base, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  metaLabel: { color: COLORS.muted, flex: 1, fontSize: FONT.base },
  metaValue: { color: COLORS.onSurface, fontSize: FONT.base, fontWeight: '600' },
  personRow: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center', marginTop: SPACING.md },
  personName: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  personSub: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.brand, borderRadius: RADIUS.pill },
  smallBtnText: { color: '#fff', fontWeight: '700', fontSize: FONT.sm },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, marginTop: 6, borderWidth: 1, borderColor: COLORS.border },
  fileName: { color: COLORS.onSurface, fontSize: FONT.base, fontWeight: '600' },
  fileMeta: { color: COLORS.muted, fontSize: FONT.sm },
  statusBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.pill, borderWidth: 1.5 },
  commentRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border },
  commentAuthor: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  commentDate: { fontSize: FONT.sm, color: COLORS.muted, marginTop: 2 },
  commentText: { fontSize: FONT.base, color: COLORS.onSurface, marginTop: 4, lineHeight: 20 },
  commentInputRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md, alignItems: 'flex-end' },
  input: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: 12, fontSize: FONT.base, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border, minHeight: 44 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm, paddingVertical: 6 },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.brand, marginTop: 6 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '85%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  assigneeRow: { padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  assigneeRowActive: { borderColor: COLORS.brand, borderWidth: 2 },
  primaryBtn: { marginTop: SPACING.lg, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginBottom: SPACING.lg },
});
