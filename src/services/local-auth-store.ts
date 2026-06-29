import * as SQLite from 'expo-sqlite';

import { createPasswordSalt, hashPassword, verifyPassword } from '@/services/password';
import type { SigmaUser } from '@/types/auth';

type CachedUserRow = {
  nickName: string;
  nombre: string;
  correo: string;
  estado: string;
  proveedor: number;
  fasesAprobacion: number;
  permisoAdmin: number;
  permisoSolicitante: number;
  permisoAprobador: number;
  permisoCobrador: number;
  permisoReportes: number;
  permisoSolicitudes: number;
  permisoAdminCatalogo: number;
  permisoValidar: number;
  permisoPresupuesto: number;
  permisoContratos: number;
  permisoTipoSolicitud: number;
  permisoTipoContrato: number;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
  lastLoginAt: string;
};

type LocalLoginResult =
  | { ok: true; user: SigmaUser }
  | { ok: false; message: string };

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

function boolToNumber(value: boolean) {
  return value ? 1 : 0;
}

function numberToBool(value: number) {
  return value === 1;
}

function rowToUser(row: CachedUserRow): SigmaUser {
  return {
    nickName: row.nickName,
    nombre: row.nombre,
    correo: row.correo,
    estado: row.estado,
    proveedor: row.proveedor,
    fasesAprobacion: row.fasesAprobacion ?? 0,
    permisoAdmin: numberToBool(row.permisoAdmin),
    permisoSolicitante: numberToBool(row.permisoSolicitante),
    permisoAprobador: numberToBool(row.permisoAprobador),
    permisoCobrador: numberToBool(row.permisoCobrador),
    permisoReportes: numberToBool(row.permisoReportes),
    permisoSolicitudes: numberToBool(row.permisoSolicitudes),
    permisoAdminCatalogo: numberToBool(row.permisoAdminCatalogo),
    permisoValidar: numberToBool(row.permisoValidar),
    permisoPresupuesto: numberToBool(row.permisoPresupuesto),
    permisoContratos: numberToBool(row.permisoContratos),
    permisoTipoSolicitud: numberToBool(row.permisoTipoSolicitud),
    permisoTipoContrato: numberToBool(row.permisoTipoContrato),
  };
}

async function openDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('sigmapp.db');
  }

  return databasePromise;
}

async function ensureCachedUsersColumn(
  db: SQLite.SQLiteDatabase,
  name: string,
  definition: string,
) {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(cached_users)');
  const exists = columns.some((column) => column.name === name);

  if (!exists) {
    await db.execAsync(`ALTER TABLE cached_users ADD COLUMN ${name} ${definition}`);
  }
}

export async function initializeLocalAuthStore() {
  const db = await openDatabase();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS cached_users (
      nickName TEXT PRIMARY KEY NOT NULL,
      nombre TEXT NOT NULL,
      correo TEXT NOT NULL,
      estado TEXT NOT NULL,
      proveedor INTEGER NOT NULL DEFAULT 0,
      fasesAprobacion INTEGER NOT NULL DEFAULT 0,
      permisoAdmin INTEGER NOT NULL DEFAULT 0,
      permisoSolicitante INTEGER NOT NULL DEFAULT 0,
      permisoAprobador INTEGER NOT NULL DEFAULT 0,
      permisoCobrador INTEGER NOT NULL DEFAULT 0,
      permisoReportes INTEGER NOT NULL DEFAULT 0,
      permisoSolicitudes INTEGER NOT NULL DEFAULT 0,
      permisoAdminCatalogo INTEGER NOT NULL DEFAULT 0,
      permisoValidar INTEGER NOT NULL DEFAULT 0,
      permisoPresupuesto INTEGER NOT NULL DEFAULT 0,
      permisoContratos INTEGER NOT NULL DEFAULT 0,
      permisoTipoSolicitud INTEGER NOT NULL DEFAULT 0,
      permisoTipoContrato INTEGER NOT NULL DEFAULT 0,
      passwordSalt TEXT NOT NULL,
      passwordHash TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastLoginAt TEXT NOT NULL
    );
  `);

  await ensureCachedUsersColumn(db, 'fasesAprobacion', 'INTEGER NOT NULL DEFAULT 0');
}

export async function saveAuthenticatedUser(user: SigmaUser, password: string) {
  const db = await openDatabase();
  const passwordSalt = await createPasswordSalt();
  const passwordHash = await hashPassword(user.nickName, password, passwordSalt);
  const now = new Date().toISOString();

  await db.runAsync(
    `
      INSERT INTO cached_users (
        nickName,
        nombre,
        correo,
        estado,
        proveedor,
        fasesAprobacion,
        permisoAdmin,
        permisoSolicitante,
        permisoAprobador,
        permisoCobrador,
        permisoReportes,
        permisoSolicitudes,
        permisoAdminCatalogo,
        permisoValidar,
        permisoPresupuesto,
        permisoContratos,
        permisoTipoSolicitud,
        permisoTipoContrato,
        passwordSalt,
        passwordHash,
        updatedAt,
        lastLoginAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(nickName) DO UPDATE SET
        nombre = excluded.nombre,
        correo = excluded.correo,
        estado = excluded.estado,
        proveedor = excluded.proveedor,
        fasesAprobacion = excluded.fasesAprobacion,
        permisoAdmin = excluded.permisoAdmin,
        permisoSolicitante = excluded.permisoSolicitante,
        permisoAprobador = excluded.permisoAprobador,
        permisoCobrador = excluded.permisoCobrador,
        permisoReportes = excluded.permisoReportes,
        permisoSolicitudes = excluded.permisoSolicitudes,
        permisoAdminCatalogo = excluded.permisoAdminCatalogo,
        permisoValidar = excluded.permisoValidar,
        permisoPresupuesto = excluded.permisoPresupuesto,
        permisoContratos = excluded.permisoContratos,
        permisoTipoSolicitud = excluded.permisoTipoSolicitud,
        permisoTipoContrato = excluded.permisoTipoContrato,
        passwordSalt = excluded.passwordSalt,
        passwordHash = excluded.passwordHash,
        updatedAt = excluded.updatedAt,
        lastLoginAt = excluded.lastLoginAt
    `,
    [
      user.nickName,
      user.nombre,
      user.correo,
      user.estado,
      user.proveedor,
      user.fasesAprobacion,
      boolToNumber(user.permisoAdmin),
      boolToNumber(user.permisoSolicitante),
      boolToNumber(user.permisoAprobador),
      boolToNumber(user.permisoCobrador),
      boolToNumber(user.permisoReportes),
      boolToNumber(user.permisoSolicitudes),
      boolToNumber(user.permisoAdminCatalogo),
      boolToNumber(user.permisoValidar),
      boolToNumber(user.permisoPresupuesto),
      boolToNumber(user.permisoContratos),
      boolToNumber(user.permisoTipoSolicitud),
      boolToNumber(user.permisoTipoContrato),
      passwordSalt,
      passwordHash,
      now,
      now,
    ],
  );
}

export async function getCachedUser(nickName: string) {
  const db = await openDatabase();
  const row = await db.getFirstAsync<CachedUserRow>(
    'SELECT * FROM cached_users WHERE lower(nickName) = lower(?) LIMIT 1',
    [nickName],
  );

  return row ? rowToUser(row) : null;
}

export async function validateLocalCredentials(
  nickName: string,
  password: string,
): Promise<LocalLoginResult> {
  const db = await openDatabase();
  const row = await db.getFirstAsync<CachedUserRow>(
    'SELECT * FROM cached_users WHERE lower(nickName) = lower(?) LIMIT 1',
    [nickName],
  );

  if (!row) {
    return {
      ok: false,
      message: 'Este usuario todavia no tiene una copia local. Inicie sesion con conexion primero.',
    };
  }

  if (row.estado.toLowerCase() !== 'activo') {
    return {
      ok: false,
      message: 'El usuario guardado localmente no esta activo.',
    };
  }

  const isValid = await verifyPassword(row.nickName, password, row.passwordSalt, row.passwordHash);

  if (!isValid) {
    return {
      ok: false,
      message: 'Usuario o password incorrecto.',
    };
  }

  await db.runAsync('UPDATE cached_users SET lastLoginAt = ? WHERE nickName = ?', [
    new Date().toISOString(),
    row.nickName,
  ]);

  return {
    ok: true,
    user: rowToUser(row),
  };
}
