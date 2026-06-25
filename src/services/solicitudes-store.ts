import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import type { CrearSolicitudPayload, SolicitudCatalogs } from '@/types/solicitudes';

type CatalogKey = keyof SolicitudCatalogs;

type CatalogRow = {
  catalog: CatalogKey;
  id: string;
  nombre: string;
  detalle: string | null;
  precio: number | null;
  estado: string | null;
  extraJson: string | null;
};

export type PendingSolicitud = {
  localId: string;
  usuarioSolicitante: string;
  payload: CrearSolicitudPayload;
  status: string;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
};

type PendingSolicitudRow = {
  localId: string;
  usuarioSolicitante: string;
  payloadJson: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  lastError: string | null;
};

const CATALOG_KEYS: CatalogKey[] = [
  'areas',
  'zonas',
  'tiposEquipo',
  'proveedores',
  'contratos',
  'acompActividades',
  'tiposSolicitud',
];

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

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

async function openDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('sigmapp.db');
  }

  return databasePromise;
}

export async function initializeSolicitudesStore() {
  const db = await openDatabase();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS solicitud_catalog_items (
      catalog TEXT NOT NULL,
      id TEXT NOT NULL,
      nombre TEXT NOT NULL,
      detalle TEXT,
      precio REAL,
      estado TEXT,
      extraJson TEXT,
      updatedAt TEXT NOT NULL,
      PRIMARY KEY (catalog, id)
    );

    CREATE TABLE IF NOT EXISTS pending_solicitudes (
      localId TEXT PRIMARY KEY NOT NULL,
      usuarioSolicitante TEXT NOT NULL,
      payloadJson TEXT NOT NULL,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastError TEXT
    );
  `);
}

export async function saveCatalogs(catalogs: SolicitudCatalogs) {
  const db = await openDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const catalog of CATALOG_KEYS) {
      await db.runAsync('DELETE FROM solicitud_catalog_items WHERE catalog = ?', [catalog]);

      for (const item of catalogs[catalog]) {
        await db.runAsync(
          `
            INSERT INTO solicitud_catalog_items (
              catalog,
              id,
              nombre,
              detalle,
              precio,
              estado,
              extraJson,
              updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            catalog,
            item.id,
            item.nombre,
            item.detalle ?? null,
            item.precio ?? null,
            item.estado ?? null,
            item.extra ? JSON.stringify(item.extra) : null,
            now,
          ],
        );
      }
    }
  });
}

export async function getLocalCatalogs() {
  const db = await openDatabase();
  const catalogs = emptyCatalogs();
  const rows = await db.getAllAsync<CatalogRow>(
    `
      SELECT catalog, id, nombre, detalle, precio, estado, extraJson
      FROM solicitud_catalog_items
      ORDER BY catalog, nombre
    `,
  );

  for (const row of rows) {
    if (!CATALOG_KEYS.includes(row.catalog)) {
      continue;
    }

    catalogs[row.catalog].push({
      id: row.id,
      nombre: row.nombre,
      detalle: row.detalle ?? undefined,
      precio: row.precio ?? undefined,
      estado: row.estado ?? undefined,
      extra: row.extraJson ? JSON.parse(row.extraJson) : undefined,
    });
  }

  return catalogs;
}

export function hasLocalCatalogData(catalogs: SolicitudCatalogs) {
  return CATALOG_KEYS.some((key) => catalogs[key].length > 0);
}

export async function savePendingSolicitud(payload: CrearSolicitudPayload, lastError?: string) {
  const db = await openDatabase();
  const now = new Date().toISOString();
  const localId = Crypto.randomUUID();

  await db.runAsync(
    `
      INSERT INTO pending_solicitudes (
        localId,
        usuarioSolicitante,
        payloadJson,
        status,
        createdAt,
        updatedAt,
        lastError
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      localId,
      payload.usuarioSolicitante,
      JSON.stringify(payload),
      'pending',
      now,
      now,
      lastError ?? null,
    ],
  );

  return localId;
}

export async function getPendingSolicitudes(usuarioSolicitante: string) {
  const db = await openDatabase();
  const rows = await db.getAllAsync<PendingSolicitudRow>(
    `
      SELECT localId, usuarioSolicitante, payloadJson, status, createdAt, updatedAt, lastError
      FROM pending_solicitudes
      WHERE usuarioSolicitante = ?
        AND status = 'pending'
      ORDER BY createdAt DESC
    `,
    [usuarioSolicitante],
  );

  return rows.map((row) => ({
    localId: row.localId,
    usuarioSolicitante: row.usuarioSolicitante,
    payload: JSON.parse(row.payloadJson) as CrearSolicitudPayload,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastError: row.lastError ?? undefined,
  }));
}

export async function getPendingSolicitud(localId: string) {
  const db = await openDatabase();
  const row = await db.getFirstAsync<PendingSolicitudRow>(
    `
      SELECT localId, usuarioSolicitante, payloadJson, status, createdAt, updatedAt, lastError
      FROM pending_solicitudes
      WHERE localId = ?
        AND status = 'pending'
      LIMIT 1
    `,
    [localId],
  );

  if (!row) {
    return null;
  }

  return {
    localId: row.localId,
    usuarioSolicitante: row.usuarioSolicitante,
    payload: JSON.parse(row.payloadJson) as CrearSolicitudPayload,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastError: row.lastError ?? undefined,
  };
}

export async function updatePendingSolicitudPayload(localId: string, payload: CrearSolicitudPayload) {
  const db = await openDatabase();

  await db.runAsync(
    `
      UPDATE pending_solicitudes
      SET usuarioSolicitante = ?,
          payloadJson = ?,
          updatedAt = ?,
          lastError = NULL
      WHERE localId = ?
        AND status = 'pending'
    `,
    [payload.usuarioSolicitante, JSON.stringify(payload), new Date().toISOString(), localId],
  );
}

export async function deletePendingSolicitud(localId: string) {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM pending_solicitudes WHERE localId = ?', [localId]);
}

export async function updatePendingSolicitudError(localId: string, lastError: string) {
  const db = await openDatabase();
  await db.runAsync(
    `
      UPDATE pending_solicitudes
      SET lastError = ?,
          updatedAt = ?
      WHERE localId = ?
    `,
    [lastError, new Date().toISOString(), localId],
  );
}
