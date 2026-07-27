import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { ROLES } from '@/src/constants/roles';
import { useAuth } from '@/src/context/auth';

export default function Register() {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState<string>(ROLES[0].value);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    if (!email || !password || !fullName) { setErr('Заполните все поля'); return; }
    if (password.length < 6) { setErr('Пароль минимум 6 символов'); return; }
    try {
      setLoading(true);
      await register(email.trim(), password, fullName.trim(), role, company.trim());
      router.replace('/(tabs)/projects');
    } catch (e: any) {
      setErr(e.message || 'Ошибка регистрации');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }} edges={['top']}>
      <View style={styles.header}>
        <Pressable testID="register-back-button" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Регистрация</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxxl }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>ФИО</Text>
          <TextInput
            testID="register-fullname-input"
            style={styles.input} value={fullName} onChangeText={setFullName}
            placeholder="Иванов Иван Иванович" placeholderTextColor={COLORS.muted}
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            testID="register-email-input"
            style={styles.input} value={email} onChangeText={setEmail}
            autoCapitalize="none" keyboardType="email-address"
            placeholder="you@company.ru" placeholderTextColor={COLORS.muted}
          />

          <Text style={styles.label}>Пароль</Text>
          <TextInput
            testID="register-password-input"
            style={styles.input} value={password} onChangeText={setPassword}
            secureTextEntry placeholder="Минимум 6 символов" placeholderTextColor={COLORS.muted}
          />

          <Text style={styles.label}>Компания (необязательно)</Text>
          <TextInput
            testID="register-company-input"
            style={styles.input} value={company} onChangeText={setCompany}
            placeholder="ООО «СтройГрупп»" placeholderTextColor={COLORS.muted}
          />

          <Text style={[styles.label, { marginTop: SPACING.lg }]}>Роль</Text>
          <View style={{ gap: SPACING.sm }}>
            {ROLES.map((r) => (
              <Pressable
                key={r.value}
                testID={`role-option-${r.value}`}
                onPress={() => setRole(r.value)}
                style={[styles.roleRow, role === r.value && styles.roleRowActive]}
              >
                <View style={[styles.roleDot, { backgroundColor: r.color }]}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{r.short}</Text>
                </View>
                <Text style={[styles.roleLabel, role === r.value && { fontWeight: '700' }]}>{r.label}</Text>
                {role === r.value && <Ionicons name="checkmark-circle" size={22} color={COLORS.brand} />}
              </Pressable>
            ))}
          </View>

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <Pressable
            testID="register-submit-button"
            disabled={loading} onPress={onSubmit}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, loading && { opacity: 0.7 }]}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Создать аккаунт</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surfaceSecondary,
  },
  headerTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: FONT.sm, fontWeight: '600', color: COLORS.onSurfaceTertiary, marginTop: SPACING.md, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md,
    paddingVertical: 14, fontSize: FONT.lg, color: COLORS.onSurface,
    borderWidth: 1, borderColor: COLORS.border,
  },
  roleRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surfaceSecondary,
    padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.md,
  },
  roleRowActive: { borderColor: COLORS.brand, borderWidth: 2 },
  roleDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  roleLabel: { flex: 1, fontSize: FONT.base, color: COLORS.onSurface },
  primaryBtn: {
    marginTop: SPACING.xl, backgroundColor: COLORS.brand, borderRadius: RADIUS.md,
    paddingVertical: 16, alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: FONT.lg, fontWeight: '700' },
  err: { color: COLORS.error, marginTop: SPACING.md, fontSize: FONT.sm },
});
