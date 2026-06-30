import * as SQLite from 'expo-sqlite';

export const LOCAL_DATABASE_NAME = 'sigmapp.db';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function openLocalDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(LOCAL_DATABASE_NAME);
  }

  return databasePromise;
}
