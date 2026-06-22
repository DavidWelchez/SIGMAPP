import { useState } from 'react';
import {
  ActivityIndicator,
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
import { MaxContentWidth, Spacing } from '@/constants/theme';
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
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
            style={styles.scrollView}>
            <View style={styles.brandBlock}>
              <ThemedText type="title" style={styles.brand}>
                SIGMAPP
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.subtitle}>
                Acceso movil a SIGMA
              </ThemedText>
            </View>

            <ThemedView type="backgroundElement" style={styles.form}>
              <View style={styles.field}>
                <ThemedText type="smallBold">Usuario</ThemedText>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isSubmitting}
                  onChangeText={setUsuario}
                  placeholder="nickName"
                  placeholderTextColor={theme.textSecondary}
                  returnKeyType="next"
                  style={[styles.input, { borderColor: theme.backgroundSelected, color: theme.text }]}
                  value={usuario}
                />
              </View>

              <View style={styles.field}>
                <ThemedText type="smallBold">Password</ThemedText>
                <TextInput
                  editable={!isSubmitting}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={theme.textSecondary}
                  returnKeyType="done"
                  secureTextEntry
                  style={[styles.input, { borderColor: theme.backgroundSelected, color: theme.text }]}
                  value={password}
                  onSubmitEditing={handleLogin}
                />
              </View>

              {!!message && (
                <ThemedView style={styles.message}>
                  <ThemedText type="small" style={styles.messageText}>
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
                    Iniciar sesion
                  </ThemedText>
                )}
              </Pressable>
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
    padding: Spacing.four,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.four,
  },
  brandBlock: {
    gap: Spacing.two,
  },
  brand: {
    fontSize: 44,
    lineHeight: 50,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 24,
  },
  form: {
    borderRadius: Spacing.two,
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    backgroundColor: 'transparent',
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
    minHeight: 48,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#116B5F',
  },
  buttonDisabled: {
    opacity: 0.72,
  },
  buttonText: {
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.82,
  },
});
