import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

export function LoginScreen() {
  const theme = useTheme();
  const { login } = useAuth();
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin() {
    setIsSubmitting(true);
    setMessage('');

    try {
      const result = await login(usuario, password);
      if (!result.ok) {
        setMessage(result.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ThemedView style={styles.screen}>
      <View style={styles.topPlate} />
      <View style={styles.softAccent} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
            style={styles.scrollView}>
            <ThemedView type="backgroundElement" style={styles.loginCard}>
              <View style={styles.cardHeader}>
                <View style={styles.headerAccent} />
                <Image
                  resizeMode="contain"
                  source={require('@/assets/images/sigma-logo.png')}
                  style={styles.logo}
                />

                <View style={styles.titleBlock}>
                  <ThemedText type="title" style={styles.title}>
                    SIGMAPP
                  </ThemedText>

                  <ThemedText type="default" style={styles.subtitle}>
                    Control movil de equipos
                  </ThemedText>
                </View>
              </View>

              <View style={styles.form}>
                <View style={styles.field}>
                  <ThemedText type="smallBold">Usuario</ThemedText>
                  <TextInput
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    onChangeText={setUsuario}
                    placeholder="Usuario"
                    placeholderTextColor={theme.textSecondary}
                    returnKeyType="next"
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={usuario}
                  />
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Contrasena</ThemedText>
                  <TextInput
                    editable={!isSubmitting}
                    onChangeText={setPassword}
                    placeholder="Contrasena"
                    placeholderTextColor={theme.textSecondary}
                    returnKeyType="done"
                    secureTextEntry
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={password}
                    onSubmitEditing={handleLogin}
                  />
                </View>

                {!!message && (
                  <ThemedView style={styles.message}>
                    <ThemedText type="small" selectable style={styles.messageText}>
                      {message}
                    </ThemedText>
                  </ThemedView>
                )}

                <Pressable
                  disabled={isSubmitting}
                  onPress={handleLogin}
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.pressed,
                    isSubmitting && styles.buttonDisabled,
                  ]}>
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <ThemedText type="smallBold" style={styles.buttonText}>
                      Ingresar
                    </ThemedText>
                  )}
                </Pressable>
              </View>

              <ThemedText type="small" themeColor="textSecondary" style={styles.footerText}>
                Acceso seguro para operacion movil
              </ThemedText>
            </ThemedView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#EEF2F7',
  },
  topPlate: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: '52%',
    backgroundColor: '#E9EEF7',
  },
  softAccent: {
    position: 'absolute',
    top: 104,
    right: -64,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(216, 90, 69, 0.14)',
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 440,
  },
  loginCard: {
    width: '100%',
    borderRadius: Spacing.two,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D8DEE8',
    backgroundColor: '#FFFFFF',
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
    elevation: 5,
  },
  cardHeader: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: '#F5F6F8',
  },
  headerAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: '#D85A45',
  },
  logo: {
    width: '100%',
    height: 84,
  },
  titleBlock: {
    gap: Spacing.one,
    alignItems: 'center',
  },
  title: {
    fontSize: 34,
    lineHeight: 38,
    color: '#18223A',
  },
  subtitle: {
    color: '#687080',
    lineHeight: 22,
  },
  form: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
  },
  field: {
    gap: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    minHeight: 54,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  },
  message: {
    backgroundColor: '#FFE8E5',
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  messageText: {
    color: '#9B1C1C',
  },
  button: {
    minHeight: 52,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D85A45',
  },
  buttonDisabled: {
    opacity: 0.72,
  },
  buttonText: {
    color: '#ffffff',
  },
  footerText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.82,
  },
});
