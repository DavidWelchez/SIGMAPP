import Constants from 'expo-constants';
import * as Network from 'expo-network';
import { Platform } from 'react-native';

import type { SigmaUser } from '@/types/auth';

type SigmaAppConfig = {
  sigmappApiBaseUrl?: string;
  sigmappApiSecret?: string;
};

type RemoteLoginResult =
  | { status: 'success'; user: SigmaUser; token: string; tokenExpiresAt: string }
  | { status: 'invalid'; message: string }
  | { status: 'unavailable'; message: string };

const LOGIN_TIMEOUT_MS = 10000;
const DEFAULT_API_BASE_URL = 'https://localhost:44310/api';
const DEFAULT_API_SECRET =
  '+PF3q3aT4hR0m+svt+WUFZf5LOmsoUEl+7CB1d+w9nA6LG+dTv85ddh1Yo5ghMxs';

function getPublicEnv(name: string) {
  const runtime = globalThis as {
    process?: {
      env?: Record<string, string | undefined>;
    };
  };

  return runtime.process?.env?.[name]?.trim();
}

export function getApiConfig() {
  const extra = (Constants.expoConfig?.extra ?? {}) as SigmaAppConfig;
  const baseUrl =
    extra.sigmappApiBaseUrl?.trim() ||
    getPublicEnv('EXPO_PUBLIC_SIGMAPP_API_BASE_URL') ||
    DEFAULT_API_BASE_URL;
  const secret =
    extra.sigmappApiSecret?.trim() ||
    getPublicEnv('EXPO_PUBLIC_SIGMAPP_API_SECRET') ||
    DEFAULT_API_SECRET;

  return {
    baseUrl,
    secret,
  };
}

export function buildApiUrl(path: string, baseUrl = getApiConfig().baseUrl) {
  const normalizedBaseUrl = baseUrl.replace(/\/$/, '');
  const normalizedPath = path.replace(/^\//, '');
  const apiPath = normalizedBaseUrl.toLowerCase().endsWith('/api')
    ? `/${normalizedPath}`
    : `/api/${normalizedPath}`;

  return `${normalizedBaseUrl}${apiPath}`;
}

export function buildApiRequestUrl(path: string, queryParams?: Record<string, string>) {
  const { baseUrl } = getApiConfig();
  const url =
    Platform.OS === 'web' && pointsToLocalhost(baseUrl)
      ? `/api/sigma-proxy?path=${encodeURIComponent(path.replace(/^\//, ''))}`
      : buildApiUrl(path, baseUrl);

  if (!queryParams) {
    return url;
  }

  const query = new URLSearchParams(queryParams).toString();
  const separator = url.includes('?') ? '&' : '?';

  return `${url}${separator}${query}`;
}

function buildLoginUrl(baseUrl: string) {
  return buildApiUrl('auth/login', baseUrl);
}

function pointsToLocalhost(baseUrl: string) {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

function getField(record: Record<string, unknown>, camelName: string, pascalName: string) {
  return record[camelName] ?? record[pascalName];
}

function getString(record: Record<string, unknown>, camelName: string, pascalName: string) {
  const value = getField(record, camelName, pascalName);
  return typeof value === 'string' ? value : '';
}

function getNumber(record: Record<string, unknown>, camelName: string, pascalName: string) {
  const value = getField(record, camelName, pascalName);

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  return 0;
}

function getNumberFromAliases(record: Record<string, unknown>, aliases: string[]) {
  for (const alias of aliases) {
    const value = record[alias];

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      const numberValue = Number(value);
      if (Number.isFinite(numberValue)) {
        return numberValue;
      }
    }
  }

  return 0;
}

function getBoolean(record: Record<string, unknown>, camelName: string, pascalName: string) {
  const value = getField(record, camelName, pascalName);

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value === 1;
  }

  if (typeof value === 'string') {
    return value.toLowerCase() === 'true' || value === '1';
  }

  return false;
}

function normalizeSigmaUser(rawUser: unknown): SigmaUser | null {
  if (!rawUser || typeof rawUser !== 'object') {
    return null;
  }

  const record = rawUser as Record<string, unknown>;
  const nickName = getString(record, 'nickName', 'NickName').trim();

  if (!nickName) {
    return null;
  }

  return {
    nickName,
    nombre: getString(record, 'nombre', 'Nombre'),
    correo: getString(record, 'correo', 'Correo'),
    estado: getString(record, 'estado', 'Estado'),
    proveedor: getNumber(record, 'proveedor', 'Proveedor'),
    fasesAprobacion: getNumberFromAliases(record, [
      'fasesAprobacion',
      'fasesAprobación',
      'FasesAprobacion',
      'FasesAprobación',
      'Fases Aprobacion',
      'Fases Aprobación',
      'fases',
      'Fases',
    ]),
    permisoAdmin: getBoolean(record, 'permisoAdmin', 'PermisoAdmin'),
    permisoSolicitante: getBoolean(record, 'permisoSolicitante', 'PermisoSolicitante'),
    permisoAprobador: getBoolean(record, 'permisoAprobador', 'PermisoAprobador'),
    permisoCobrador: getBoolean(record, 'permisoCobrador', 'PermisoCobrador'),
    permisoReportes: getBoolean(record, 'permisoReportes', 'PermisoReportes'),
    permisoSolicitudes: getBoolean(record, 'permisoSolicitudes', 'PermisoSolicitudes'),
    permisoAdminCatalogo: getBoolean(record, 'permisoAdminCatalogo', 'PermisoAdminCatalogo'),
    permisoValidar: getBoolean(record, 'permisoValidar', 'PermisoValidar'),
    permisoPresupuesto: getBoolean(record, 'permisoPresupuesto', 'PermisoPresupuesto'),
    permisoContratos: getBoolean(record, 'permisoContratos', 'PermisoContratos'),
    permisoTipoSolicitud: getBoolean(record, 'permisoTipoSolicitud', 'PermisoTipoSolicitud'),
    permisoTipoContrato: getBoolean(record, 'permisoTipoContrato', 'PermisoTipoContrato'),
  };
}

function normalizeLoginResponse(rawData: unknown): {
  user: SigmaUser;
  token: string;
  tokenExpiresAt: string;
} | null {
  if (!rawData || typeof rawData !== 'object') {
    return null;
  }

  const data = rawData as Record<string, unknown>;
  const success = getField(data, 'success', 'Success') === true;
  const rawUser = getField(data, 'usuario', 'Usuario');
  const token = getString(data, 'token', 'Token').trim();
  const tokenExpiresAt = getString(data, 'tokenExpiresAt', 'TokenExpiresAt').trim();
  const user = success ? normalizeSigmaUser(rawUser) : null;

  return success && user && token && tokenExpiresAt ? { user, token, tokenExpiresAt } : null;
}

function getLoginMessage(status: number) {
  if (status === 400) {
    return 'Debe ingresar usuario y password.';
  }

  if (status === 401) {
    return 'Usuario o password incorrecto.';
  }

  if (status === 403) {
    return 'El usuario no esta activo en SIGMA.';
  }

  if (status === 500) {
    return 'El API de SIGMA no tiene configurado el secreto de SIGMAPP.';
  }

  return 'No se pudo validar el usuario en SIGMA.';
}

export async function hasNetworkConnection() {
  const networkState = await Network.getNetworkStateAsync();
  return networkState.isConnected !== false && networkState.isInternetReachable !== false;
}

export async function loginWithSigmaApi(usuario: string, password: string): Promise<RemoteLoginResult> {
  const { baseUrl, secret } = getApiConfig();

  if (!baseUrl) {
    return {
      status: 'unavailable',
      message: 'La URL del API de SIGMA no esta configurada.',
    };
  }

  if (Platform.OS !== 'web' && pointsToLocalhost(baseUrl)) {
    return {
      status: 'unavailable',
      message:
        'La URL del API apunta a localhost. En un dispositivo movil use la URL publicada de SIGMA o la IP de la computadora en la red.',
    };
  }

  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | null = null;

  try {
    if (!(await hasNetworkConnection())) {
      return {
        status: 'unavailable',
        message: 'No hay conexion disponible para contactar SIGMA.',
      };
    }

    timeout = setTimeout(() => controller.abort(), LOGIN_TIMEOUT_MS);

    const response = await fetch(buildLoginUrl(baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SIGMAPP-SECRET': secret,
      },
      body: JSON.stringify({ usuario, password }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: 'invalid',
        message: getLoginMessage(response.status),
      };
    }

    let loginData: { user: SigmaUser; token: string; tokenExpiresAt: string } | null;

    try {
      loginData = normalizeLoginResponse(await response.json());
    } catch {
      return {
        status: 'invalid',
        message: 'SIGMA respondio con un formato inesperado.',
      };
    }

    if (!loginData) {
      return {
        status: 'invalid',
        message: 'La respuesta de SIGMA no incluyo credenciales validas.',
      };
    }

    return {
      status: 'success',
      user: loginData.user,
      token: loginData.token,
      tokenExpiresAt: loginData.tokenExpiresAt,
    };
  } catch {
    const message =
      Platform.OS === 'web'
        ? 'No se pudo contactar el API de SIGMA desde web. Revise que el API permita CORS/OPTIONS desde el puerto de Expo.'
        : 'No se pudo contactar el API de SIGMA.';

    return {
      status: 'unavailable',
      message,
    };
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}
