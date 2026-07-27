import { View, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/src/context/auth';
import { COLORS } from '@/src/constants/theme';

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface }}>
        <ActivityIndicator color={COLORS.brand} />
      </View>
    );
  }
  return user ? <Redirect href="/(tabs)/projects" /> : <Redirect href="/(auth)/login" />;
}
