import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

import { getCachedUser, initializeLocalAuthStore, saveAuthenticatedUser, validateLocalCredentials } from '@/services/local-auth-store';
import { clearSession, getSavedSession, saveSession } from '@/services/session-store';
import { loginWithSigmaApi } from '@/services/sigma-api';
import type { AuthSource, SigmaUser } from '@/types/auth';

type LoginResult = {
  ok: boolean;
  message: string;
};

type AuthContextValue = {
  authSource: AuthSource | null;
  isLoading: boolean;
  login: (usuario: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  user: SigmaUser | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<SigmaUser | null>(null);
  const [authSource, setAuthSource] = useState<AuthSource | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        await initializeLocalAuthStore();

        const savedSession = await getSavedSession();
        if (!savedSession) {
          return;
        }

        const cachedUser = await getCachedUser(savedSession.nickName);
        if (!cachedUser) {
          await clearSession();
          return;
        }

        if (isMounted) {
          setUser(cachedUser);
          setAuthSource(savedSession.source);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      authSource,
      isLoading,
      user,
      login: async (usuario: string, password: string) => {
        const trimmedUser = usuario.trim();

        if (!trimmedUser || !password) {
          return {
            ok: false,
            message: 'Ingrese usuario y password.',
          };
        }

        const remoteResult = await loginWithSigmaApi(trimmedUser, password);

        if (remoteResult.status === 'success') {
          await saveAuthenticatedUser(remoteResult.user, password);
          await saveSession({
            nickName: remoteResult.user.nickName,
            source: 'api',
            loggedInAt: new Date().toISOString(),
            authToken: remoteResult.token,
            tokenExpiresAt: remoteResult.tokenExpiresAt,
          });
          setUser(remoteResult.user);
          setAuthSource('api');

          return {
            ok: true,
            message: 'Sesion iniciada con SIGMA.',
          };
        }

        if (remoteResult.status === 'invalid') {
          return {
            ok: false,
            message: remoteResult.message,
          };
        }

        const localResult = await validateLocalCredentials(trimmedUser, password);

        if (!localResult.ok) {
          return {
            ok: false,
            message: `${remoteResult.message} ${localResult.message}`,
          };
        }

        await saveSession({
          nickName: localResult.user.nickName,
          source: 'local',
          loggedInAt: new Date().toISOString(),
        });
        setUser(localResult.user);
        setAuthSource('local');

        return {
          ok: true,
          message: 'Sesion iniciada con la copia local.',
        };
      },
      logout: async () => {
        await clearSession();
        setUser(null);
        setAuthSource(null);
      },
    }),
    [authSource, isLoading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return value;
}
