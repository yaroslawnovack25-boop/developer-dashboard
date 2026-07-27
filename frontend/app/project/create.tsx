import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { api } from '@/src/api/client';

export default function CreateProject() {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setErr('Нужен доступ к галерее'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], base64: true, quality: 0.6,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setCover(`data:image/jpeg;base64,${a.base64}`);
    }
  };

  const submit = async () => {
    setErr(null);
    if (!name || !address) { setErr('Заполните название и адрес'); return; }
    try {
      setLoading(true);
      const p = await api.post('/projects', { name, address, description, cover_image: cover });
      router.replace(`/project/${p.id}`);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} testID="create-project-back">
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Новый проект</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg }} keyboardShouldPersistTaps="handled">
          <Pressable testID="pick-cover-button" onPress={pickImage} style={styles.imagePicker}>
            {cover ? (
              <Image source={{ uri: cover }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="image-outline" size={40} color={COLORS.muted} />
                <Text style={{ color: COLORS.muted, marginTop: 4 }}>Добавить фото обложки</Text>
              </View>
            )}
          </Pressable>

          <Text style={styles.label}>Название</Text>
          <TextInput testID="project-name-input" style={styles.input} value={name} onChangeText={setName} placeholder="Жилой комплекс..." placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Адрес</Text>
          <TextInput testID="project-address-input" style={styles.input} value={address} onChangeText={setAddress} placeholder="г. Москва, ул. ..." placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Описание</Text>
          <TextInput
            testID="project-description-input"
            style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
            value={description} onChangeText={setDescription} multiline
            placeholder="Краткое описание объекта" placeholderTextColor={COLORS.muted}
          />

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <Pressable testID="create-project-submit" disabled={loading} onPress={submit} style={[styles.primaryBtn, loading && { opacity: 0.7 }]}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Создать проект</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  imagePicker: {
    height: 180, borderRadius: RADIUS.lg, backgroundColor: COLORS.surfaceTertiary,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: SPACING.lg,
    borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed',
  },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md,
    paddingVertical: 14, fontSize: FONT.lg, color: COLORS.onSurface, borderWidth: 1, borderColor: COLORS.border,
  },
  err: { color: COLORS.error, marginTop: SPACING.md, fontSize: FONT.sm },
  primaryBtn: { marginTop: SPACING.xl, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: 16, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontSize: FONT.lg, fontWeight: '700' },
});
