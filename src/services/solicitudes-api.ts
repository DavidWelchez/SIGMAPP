import { Platform } from 'react-native';

import { getApiConfig, buildApiRequestUrl, hasNetworkConnection } from '@/services/sigma-api';
import { getSavedSession } from '@/services/session-store';
import {
  deletePendingSolicitud,
  getLocalCatalogs,
  getPendingSolicitudes,
  hasLocalCatalogData,
  initializeSolicitudesStore,
  saveCatalogs,
  savePendingSolicitud,
  updatePendingSolicitudError,
} from '@/services/solicitudes-store';
import type {
  CatalogItem,
  CrearSolicitudPayload,
  LoadCatalogsResult,
  LoadSolicitudesResult,
  SaveSolicitudResult,
  SolicitudListItem,
  SolicitudCatalogs,
} from '@/types/solicitudes';

const REQUEST_TIMEOUT_MS = 12000;

function emptyCatalogs(): SolicitudCatalogs {
  return {
    areas: [],
    zonas: [],
    tiposEquipo: [],
    proveedores: [],
    contratos: [],
    acompActividades: [],
    tiposSolicitud: [],
  };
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
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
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

function normalizeCatalogItems(rawItems: unknown): CatalogItem[] {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  const items: CatalogItem[] = [];

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') {
      continue;
    }

    const record = item as Record<string, unknown>;
    const id = getString(record, 'id', 'Id').trim();
    const nombre = getString(record, 'nombre', 'Nombre').trim();

    if (!id || !nombre) {
      continue;
    }

    items.push({
      id,
      nombre,
      detalle: getString(record, 'detalle', 'Detalle') || undefined,
      precio: getNumber(record, 'precio', 'Precio'),
      estado: getString(record, 'estado', 'Estado') || undefined,
      extra: (getField(record, 'extra', 'Extra') as Record<string, unknown> | undefined) ?? undefined,
    });
  }

  return items;
}

function normalizeCatalogs(rawData: unknown): SolicitudCatalogs {
  if (!rawData || typeof rawData !== 'object') {
    return emptyCatalogs();
  }

  const data = rawData as Record<string, unknown>;
  const catalogs = (getField(data, 'catalogos', 'Catalogos') ?? data) as Record<string, unknown>;

  return {
    areas: normalizeCatalogItems(getField(catalogs, 'areas', 'Areas')),
    zonas: normalizeCatalogItems(getField(catalogs, 'zonas', 'Zonas')),
    tiposEquipo: normalizeCatalogItems(getField(catalogs, 'tiposEquipo', 'TiposEquipo')),
    proveedores: normalizeCatalogItems(getField(catalogs, 'proveedores', 'Proveedores')),
    contratos: normalizeCatalogItems(getField(catalogs, 'contratos', 'Contratos')),
    acompActividades: normalizeCatalogItems(
      getField(catalogs, 'acompActividades', 'AcompActividades'),
    ),
    tiposSolicitud: normalizeCatalogItems(getField(catalogs, 'tiposSolicitud', 'TiposSolicitud')),
  };
}

async function fetchWithTimeout(url: string, options: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function getAuthorizedHeaders(includeJson = false) {
  const { secret } = getApiConfig();
  const session = await getSavedSession();
  const headers: Record<string, string> = {
    'X-SIGMAPP-SECRET': secret,
  };

  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }

  if (session?.authToken) {
    headers.Authorization = `Bearer ${session.authToken}`;
  }

  return headers;
}

async function getApiErrorMessage(response: Response) {
  const data = (await response.json().catch(() => null)) as
    | { message?: string; Message?: string; MessageDetail?: string }
    | null;

  return data?.message ?? data?.MessageDetail ?? data?.Message ?? `SIGMA respondio ${response.status}.`;
}

async function saveLocalPending(payload: CrearSolicitudPayload, reason: string): Promise<SaveSolicitudResult> {
  try {
    const localId = await savePendingSolicitud(payload, reason);

    return {
      status: 'local',
      localId,
      message: `La solicitud quedo pendiente en modo local. Motivo: ${reason}`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo guardar en modo local.';

    return {
      status: 'error',
      message: `No se guardo en SIGMA ni en modo local. Error local: ${message}`,
    };
  }
}

export async function saveSolicitudLocalOnly(
  payload: CrearSolicitudPayload,
  reason = 'Guardado manual de prueba.',
): Promise<SaveSolicitudResult> {
  await initializeSolicitudesStore();
  return saveLocalPending(payload, reason);
}

export async function loadSolicitudCatalogs(usuario: string): Promise<LoadCatalogsResult> {
  await initializeSolicitudesStore();

  try {
    if (!(await hasNetworkConnection())) {
      throw new Error('Sin conexion disponible.');
    }

    const url = buildApiRequestUrl('solicitudes/catalogos', { usuario });
    const response = await fetchWithTimeout(url, {
      method: 'GET',
      headers: await getAuthorizedHeaders(),
    });

    if (!response.ok) {
      throw new Error(`SIGMA respondio ${response.status}.`);
    }

    const catalogs = normalizeCatalogs(await response.json());
    await saveCatalogs(catalogs);

    return {
      catalogs,
      message: 'Catalogos actualizados desde SIGMA.',
      source: 'api',
    };
  } catch {
    const catalogs = await getLocalCatalogs();

    if (hasLocalCatalogData(catalogs)) {
      return {
        catalogs,
        message: 'Usando catalogos guardados en este dispositivo.',
        source: 'local',
      };
    }

    return {
      catalogs,
      message:
        Platform.OS === 'web'
          ? 'No se pudo contactar SIGMA y aun no hay catalogos locales.'
          : 'No hay catalogos locales. Conecte con SIGMA al menos una vez.',
      source: 'empty',
    };
  }
}

async function createSolicitudInApi(payload: CrearSolicitudPayload) {
  const createPaths = ['solicitudes/crear', 'solicitudes/Crear'];
  let lastError = 'No se pudo guardar en SIGMA.';

  for (const path of createPaths) {
    const response = await fetchWithTimeout(buildApiRequestUrl(path), {
      method: 'POST',
      headers: await getAuthorizedHeaders(true),
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      return;
    }

    lastError = await getApiErrorMessage(response);

    if (response.status !== 404) {
      break;
    }
  }

  throw new Error(lastError);
}

export async function saveSolicitud(payload: CrearSolicitudPayload): Promise<SaveSolicitudResult> {
  await initializeSolicitudesStore();

  try {
    if (!(await hasNetworkConnection())) {
      throw new Error('Sin conexion disponible.');
    }

    await createSolicitudInApi(payload);

    return {
      status: 'api',
      message: 'Solicitud guardada en SIGMA.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo contactar SIGMA.';
    return saveLocalPending(payload, message);
  }
}

function normalizeRemoteSolicitudes(rawData: unknown): SolicitudListItem[] {
  if (!rawData || typeof rawData !== 'object') {
    return [];
  }

  const data = rawData as Record<string, unknown>;
  const rawSolicitudes = getField(data, 'solicitudes', 'Solicitudes');

  if (!Array.isArray(rawSolicitudes)) {
    return [];
  }

  const solicitudes: SolicitudListItem[] = [];

  for (const item of rawSolicitudes) {
    if (!item || typeof item !== 'object') {
      continue;
    }

    const record = item as Record<string, unknown>;
    const codigo = getNumber(record, 'codigo', 'Codigo') ?? 0;
    const centroCostos = getString(record, 'centroCostos', 'CentroCostos');
    const zona = getString(record, 'zona', 'Zona');
    const estado = getString(record, 'estado', 'Estado') || 'En SIGMA';
    const fechaRegistro = getString(record, 'fechaRegistro', 'FechaRegistro');
    const puedeEditar = getBoolean(record, 'puedeEditar', 'PuedeEditar');

    solicitudes.push({
      id: `api-${codigo}`,
      codigo,
      source: 'api',
      title: codigo ? `Solicitud #${codigo}` : 'Solicitud SIGMA',
      solicitante: getString(record, 'solicitante', 'Solicitante'),
      fechaRegistro,
      centroCostos,
      zona,
      estado,
      detalles: puedeEditar ? 'Disponible para editar' : undefined,
    });
  }

  return solicitudes;
}

function pendingToSolicitudItem(pending: Awaited<ReturnType<typeof getPendingSolicitudes>>[number]) {
  const payload = pending.payload;

  return {
    id: `local-${pending.localId}`,
    source: 'local' as const,
    title: payload.actividad || 'Solicitud local',
    solicitante: payload.usuarioSolicitante,
    fechaRegistro: pending.createdAt,
    centroCostos: payload.areaId,
    zona: payload.zonaId,
    estado: 'Pendiente local',
    detalles: `${payload.equipos.length} equipo(s) - ${payload.comentarioSolicitante || 'Sin detalle'}`,
    localError: pending.lastError,
  };
}

async function fetchMisSolicitudes(usuario: string) {
  const url = buildApiRequestUrl('solicitudes/mis', { usuario });
  const response = await fetchWithTimeout(url, {
    method: 'GET',
    headers: await getAuthorizedHeaders(),
  });

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response));
  }

  return normalizeRemoteSolicitudes(await response.json());
}

export async function loadSolicitudesForUser(usuario: string): Promise<LoadSolicitudesResult> {
  await initializeSolicitudesStore();

  const pending = await getPendingSolicitudes(usuario);

  try {
    if (!(await hasNetworkConnection())) {
      throw new Error('Sin conexion disponible.');
    }

    let syncedCount = 0;

    for (const item of pending) {
      try {
        await createSolicitudInApi(item.payload);
        await deletePendingSolicitud(item.localId);
        syncedCount += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo sincronizar.';
        await updatePendingSolicitudError(item.localId, message);
      }
    }

    const [remoteSolicitudes, remainingPending] = await Promise.all([
      fetchMisSolicitudes(usuario),
      getPendingSolicitudes(usuario),
    ]);
    const localSolicitudes = remainingPending.map(pendingToSolicitudItem);

    return {
      solicitudes: [...localSolicitudes, ...remoteSolicitudes],
      message:
        syncedCount > 0
          ? `${syncedCount} solicitud(es) local(es) sincronizada(s) con SIGMA.`
          : 'Solicitudes actualizadas desde SIGMA.',
      source: 'api',
      syncedCount,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo contactar SIGMA.';

    return {
      solicitudes: pending.map(pendingToSolicitudItem),
      message: `Sin conexion con SIGMA. Mostrando solicitudes locales. Motivo: ${message}`,
      source: 'local',
      syncedCount: 0,
    };
  }
}
