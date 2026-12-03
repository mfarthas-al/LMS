import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Row, Screen, styles } from '@/ui/components';
import { colors, space } from '@/ui/theme';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;

  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: space(6) }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.brandSoft,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: space(3),
          }}
        >
          <Text style={{ fontSize: 24, fontWeight: '700', color: colors.brandText }}>
            {user.name
              .split(' ')
              .map((p) => p[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </Text>
        </View>
        <Text style={styles.h3}>{user.name}</Text>
        <Text style={styles.sub}>{user.email}</Text>
      </Card>

      <Card style={{ paddingVertical: space(1) }}>
        <Pressable onPress={() => router.push('/payments')} accessibilityRole="button">
          <Row icon="receipt-outline" label="Payments" value={<Ionicons name="chevron-forward" size={18} color={colors.faint} />} />
        </Pressable>
      </Card>

      <Text style={[styles.sub, { marginBottom: space(4), marginHorizontal: space(1) }]}>
        To change your password or sign out other devices, use the LMS website.
      </Text>

      <Button
        title="Sign out"
        variant="secondary"
        icon="log-out-outline"
        loading={signingOut}
        onPress={async () => {
          setSigningOut(true);
          await signOut();
          queryClient.clear();
        }}
      />
    </Screen>
  );
}
