import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function HomeScreen() {
  const { authSource, logout, user } = useAuth();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <ThemedText type="subtitle">Hola, {user?.nombre || user?.nickName}</ThemedText>
              <ThemedText themeColor="textSecondary">
                Sesion {authSource === 'local' ? 'local' : 'validada con SIGMA'}
              </ThemedText>
            </View>

            <Pressable
              onPress={logout}
              style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
              <ThemedText type="smallBold" style={styles.logoutText}>
                Cerrar sesion
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.summaryGrid}>
            <ThemedView type="backgroundElement" style={styles.summaryItem}>
              <ThemedText type="small" themeColor="textSecondary">
                Usuario
              </ThemedText>
              <ThemedText type="smallBold">{user?.nickName}</ThemedText>
            </ThemedView>

            <ThemedView type="backgroundElement" style={styles.summaryItem}>
              <ThemedText type="small" themeColor="textSecondary">
                Estado
              </ThemedText>
              <ThemedText type="smallBold">{user?.estado}</ThemedText>
            </ThemedView>

            <ThemedView type="backgroundElement" style={styles.summaryItem}>
              <ThemedText type="small" themeColor="textSecondary">
                Correo
              </ThemedText>
              <ThemedText type="smallBold">{user?.correo || 'Sin correo'}</ThemedText>
            </ThemedView>
          </View>

          <ThemedView type="backgroundElement" style={styles.notice}>
            <View style={styles.noticeMark} />
            <View style={styles.noticeText}>
              <ThemedText type="smallBold">Copia local activa</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Cuando SIGMA no responda, esta sesion y las credenciales guardadas permitiran entrar
                desde este dispositivo.
              </ThemedText>
            </View>
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  logout: {
    minHeight: 40,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#243B53',
  },
  logoutText: {
    color: '#ffffff',
  },
  summaryGrid: {
    gap: Spacing.three,
  },
  summaryItem: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  notice: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.three,
  },
  noticeMark: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#116B5F',
  },
  noticeText: {
    flex: 1,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.8,
  },
});
