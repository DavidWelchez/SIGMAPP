import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { SavedSession } from '@/types/auth';

const SESSION_KEY = 'sigmapp.currentSession';

function canUseWebStorage() {
  return Platform.OS === 'web' && typeof window !== 'undefined' && !!window.localStorage;
}

export async function saveSession(session: SavedSession) {
  const value = JSON.stringify(session);

  if (canUseWebStorage()) {
    window.localStorage.setItem(SESSION_KEY, value);
    return;
  }

  await SecureStore.setItemAsync(SESSION_KEY, value);
}

export async function getSavedSession(): Promise<SavedSession | null> {
  const value = canUseWebStorage()
    ? window.localStorage.getItem(SESSION_KEY)
    : await SecureStore.getItemAsync(SESSION_KEY);

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as SavedSession;
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession() {
  if (canUseWebStorage()) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }

  await SecureStore.deleteItemAsync(SESSION_KEY);
}
