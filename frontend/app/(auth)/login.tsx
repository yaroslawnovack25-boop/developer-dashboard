import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator, ImageBackground,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, SPACING, RADIUS, FONT } from '@/src/constants/theme';
import { useAuth } from '@/src/context/auth';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async () => {
    setErr(null);
    if (!email || !password) { setErr('Введите email и пароль'); return; }
    try {
      setLoading(true);
      await login(email.trim(), password);
      router.replace('/(tabs)/projects');
    } catch (e: any) {
      setErr(e.message || 'Ошибка входа');
    } finally { setLoading(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.surfaceInverse }}>
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1664662568348-24b1482b6354?w=1200&q=80' }}
        style={styles.bg}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.1)', 'rgba(28,28,30,0.85)', COLORS.surfaceInverse]}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
              <View style={styles.hero}>
                <View style={styles.logoBadge}>
                  <Ionicons name="construct" size={28} color="#fff" />
                </View>
                <Text style={styles.heroTitle}>СтройКонтроль</Text>
                <Text style={styles.heroSubtitle}>Прозрачный контроль качества{'\n'}строительных работ</Text>
              </View>

              <View style={styles.sheet}>
                <Text style={styles.title}>Вход</Text>
                <Text style={styles.subtitle}>Войдите в аккаунт для продолжения</Text>

                <Text style={styles.label}>Email</Text>
                <TextInput
                  testID="login-email-input"
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@company.ru"
                  placeholderTextColor={COLORS.muted}
                />

                <Text style={styles.label}>Пароль</Text>
                <TextInput
                  testID="login-password-input"
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.muted}
                />

                {err ? <Text style={styles.errorText}>{err}</Text> : null}

                <Pressable
                  testID="login-submit-button"
                  disabled={loading}
                  onPress={onSubmit}
                  style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, loading && { opacity: 0.7 }]}
                >
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Войти</Text>}
                </Pressable>

                <Link href="/(auth)/register" asChild>
                  <Pressable testID="go-to-register-button" style={styles.linkBtn}>
                    <Text style={styles.linkText}>Нет аккаунта? <Text style={{ fontWeight: '700' }}>Регистрация</Text></Text>
                  </Pressable>
                </Link>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  hero: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxl, alignItems: 'flex-start' },
  logoBadge: {
    width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  heroTitle: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  heroSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: FONT.lg, marginTop: SPACING.xs, lineHeight: 22 },
  sheet: {
    backgroundColor: COLORS.surfaceSecondary, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: SPACING.xl, paddingTop: SPACING.xl, paddingBottom: SPACING.xl + 8,
  },
  title: { fontSize: FONT.xxl, fontWeight: '700', color: COLORS.onSurface },
  subtitle: { fontSize: FONT.base, color: COLORS.muted, marginTop: 4, marginBottom: SPACING.lg },
  label: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginBottom: 6, marginTop: SPACING.md, fontWeight: '600' },
  input: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md,
    paddingVertical: 14, fontSize: FONT.lg, color: COLORS.onSurface,
    borderWidth: 1, borderColor: COLORS.border,
  },
  primaryBtn: {
    marginTop: SPACING.xl, backgroundColor: COLORS.brand, borderRadius: RADIUS.md,
    paddingVertical: 16, alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: FONT.lg, fontWeight: '700' },
  linkBtn: { alignItems: 'center', marginTop: SPACING.md, padding: SPACING.sm },
  linkText: { color: COLORS.onSurfaceTertiary, fontSize: FONT.base },
  errorText: { color: COLORS.error, marginTop: SPACING.sm, fontSize: FONT.sm },
});
