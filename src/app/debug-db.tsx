import * as SQLite from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopNavInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { initializeLocalAuthStore } from '@/services/local-auth-store';
import { initializeSolicitudesStore } from '@/services/solicitudes-store';

type SqliteTable = {
  columns: SqliteColumn[];
  name: string;
  rows: Record<string, unknown>[];
};

type SqliteColumn = {
  dflt_value: unknown;
  name: string;
  notnull: number;
  pk: number;
  type: string;
};

type TableNameRow = {
  name: string;
};

type CatalogNameRow = {
  catalog: string;
};

const DATABASE_NAME = 'sigmapp.db';
const CATALOG_TABLE_NAME = 'solicitud_catalog_items';
const SENSITIVE_KEYS = new Set(['passwordHash', 'passwordSalt']);

function formatValue(key: string, value: unknown) {
  if (SENSITIVE_KEYS.has(key)) {
    return value ? '[oculto]' : '';
  }

  if (value === null || value === undefined) {
    return 'null';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

function quoteIdentifier(identifier: string) {
  return `"${identifier.replace(/"/g, '""')}"`;
}

export default function DebugDbScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const { user } = useAuth();
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTableName, setSelectedTableName] = useState('');
  const [selectedTable, setSelectedTable] = useState<SqliteTable | null>(null);
  const [catalogFilters, setCatalogFilters] = useState<string[]>([]);
  const [selectedCatalogFilter, setSelectedCatalogFilter] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [isCatalogSelectorOpen, setIsCatalogSelectorOpen] = useState(false);
  const insets = {
    ...safeAreaInsets,
    bottom: safeAreaInsets.bottom + BottomTabInset + Spacing.three,
  };
  const isAdmin = !!user?.permisoAdmin;

  const loadSelectedTable = useCallback(async (tableName: string, catalogFilter = '') => {
    if (!tableName) {
      setSelectedTable(null);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await initializeLocalAuthStore();
      await initializeSolicitudesStore();
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      const quotedTableName = quoteIdentifier(tableName);
      const columns = await db.getAllAsync<SqliteColumn>(`PRAGMA table_info(${quotedTableName})`);
      const rows =
        tableName === CATALOG_TABLE_NAME && catalogFilter
          ? await db.getAllAsync<Record<string, unknown>>(
              `SELECT * FROM ${quotedTableName} WHERE catalog = ?`,
              [catalogFilter],
            )
          : await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${quotedTableName}`);

      setSelectedTable({
        columns,
        name: tableName,
        rows,
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo leer la tabla.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadDatabase = useCallback(async () => {
    if (!isAdmin) {
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await initializeLocalAuthStore();
      await initializeSolicitudesStore();
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      const tableRows = await db.getAllAsync<TableNameRow>(
        `
          SELECT name
          FROM sqlite_master
          WHERE type = 'table'
            AND name NOT LIKE 'sqlite_%'
          ORDER BY name
        `,
      );
      const tableNames = tableRows.map(({ name }) => name);
      const nextSelectedTableName =
        selectedTableName && tableNames.includes(selectedTableName)
          ? selectedTableName
          : tableNames[0] ?? '';
      const nextCatalogFilter =
        nextSelectedTableName === CATALOG_TABLE_NAME ? selectedCatalogFilter : '';

      setTables(tableNames);
      setSelectedTableName(nextSelectedTableName);
      setSelectedCatalogFilter(nextCatalogFilter);

      if (nextSelectedTableName) {
        const quotedTableName = quoteIdentifier(nextSelectedTableName);
        const columns = await db.getAllAsync<SqliteColumn>(`PRAGMA table_info(${quotedTableName})`);
        const rows =
          nextSelectedTableName === CATALOG_TABLE_NAME && nextCatalogFilter
            ? await db.getAllAsync<Record<string, unknown>>(
                `SELECT * FROM ${quotedTableName} WHERE catalog = ?`,
                [nextCatalogFilter],
              )
            : await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${quotedTableName}`);

        setSelectedTable({
          columns,
          name: nextSelectedTableName,
          rows,
        });
      } else {
        setSelectedTable(null);
      }

      if (tableNames.includes(CATALOG_TABLE_NAME)) {
        const catalogRows = await db.getAllAsync<CatalogNameRow>(
          `
            SELECT DISTINCT catalog
            FROM ${quoteIdentifier(CATALOG_TABLE_NAME)}
            ORDER BY catalog
          `,
        );
        setCatalogFilters(catalogRows.map((row) => row.catalog));
      } else {
        setCatalogFilters([]);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo leer los datos locales.');
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, selectedCatalogFilter, selectedTableName]);

  useEffect(() => {
    if (!isAdmin) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      loadDatabase();
    }, 0);

    return () => {
      clearTimeout(timeout);
    };
  }, [isAdmin, loadDatabase]);

  if (!isAdmin) {
    return (
      <ScrollView
        contentInset={insets}
        contentContainerStyle={styles.contentContainer}
        style={styles.scrollView}>
        <ThemedView style={styles.container}>
          <ThemedView type="backgroundElement" style={styles.restrictedCard}>
            <ThemedText type="subtitle">Acceso restringido</ThemedText>
            <ThemedText themeColor="textSecondary">
              Esta pantalla requiere permisos de administrador.
            </ThemedText>
          </ThemedView>
        </ThemedView>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentInset={insets}
      contentContainerStyle={styles.contentContainer}
      style={styles.scrollView}>
      <ThemedView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText type="subtitle">Datos locales</ThemedText>
            <ThemedText themeColor="textSecondary">
              Base {DATABASE_NAME}. Lectura temporal para pruebas.
            </ThemedText>
          </View>

          <Pressable
            disabled={isLoading}
            onPress={loadDatabase}
            style={({ pressed }) => [
              styles.refreshButton,
              pressed && styles.pressed,
              isLoading && styles.disabled,
            ]}>
            {isLoading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <ThemedText type="smallBold" style={styles.refreshText}>
                Refrescar
              </ThemedText>
            )}
          </Pressable>
        </View>

        {!!error && (
          <ThemedView style={styles.errorBox}>
            <ThemedText type="small" selectable style={styles.errorText}>
              {error}
            </ThemedText>
          </ThemedView>
        )}

        <ThemedView type="backgroundElement" style={styles.selectorSection}>
          <ThemedText type="smallBold">Tabla</ThemedText>
          <Pressable
            disabled={isLoading || tables.length === 0}
            onPress={() => setIsSelectorOpen((open) => !open)}
            style={({ pressed }) => [
              styles.selectorButton,
              pressed && styles.pressed,
              (isLoading || tables.length === 0) && styles.disabled,
            ]}>
            <ThemedText themeColor={selectedTableName ? 'text' : 'textSecondary'}>
              {selectedTableName || 'No hay tablas'}
            </ThemedText>
            <ThemedText themeColor="textSecondary">{isSelectorOpen ? '^' : 'v'}</ThemedText>
          </Pressable>

          {isSelectorOpen ? (
            <View style={styles.optionList}>
              {tables.map((tableName) => (
                <Pressable
                  key={tableName}
                  onPress={() => {
                    setSelectedTableName(tableName);
                    setSelectedCatalogFilter('');
                    setIsSelectorOpen(false);
                    setIsCatalogSelectorOpen(false);
                    loadSelectedTable(tableName);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    tableName === selectedTableName && styles.optionRowActive,
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold">{tableName}</ThemedText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ThemedView>

        {selectedTableName === CATALOG_TABLE_NAME ? (
          <ThemedView type="backgroundElement" style={styles.selectorSection}>
            <ThemedText type="smallBold">Catalogo</ThemedText>
            <Pressable
              disabled={isLoading || catalogFilters.length === 0}
              onPress={() => setIsCatalogSelectorOpen((open) => !open)}
              style={({ pressed }) => [
                styles.selectorButton,
                pressed && styles.pressed,
                (isLoading || catalogFilters.length === 0) && styles.disabled,
              ]}>
              <ThemedText themeColor="text">
                {selectedCatalogFilter || 'Todos'}
              </ThemedText>
              <ThemedText themeColor="textSecondary">
                {isCatalogSelectorOpen ? '^' : 'v'}
              </ThemedText>
            </Pressable>

            {isCatalogSelectorOpen ? (
              <View style={styles.optionList}>
                {['', ...catalogFilters].map((catalogName) => (
                  <Pressable
                    key={catalogName || 'todos'}
                    onPress={() => {
                      setSelectedCatalogFilter(catalogName);
                      setIsCatalogSelectorOpen(false);
                      loadSelectedTable(CATALOG_TABLE_NAME, catalogName);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      catalogName === selectedCatalogFilter && styles.optionRowActive,
                      pressed && styles.pressed,
                    ]}>
                    <ThemedText type="smallBold">{catalogName || 'Todos'}</ThemedText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </ThemedView>
        ) : null}

        {selectedTable ? (
          <ThemedView type="backgroundElement" style={styles.tableSection}>
            <View style={styles.tableHeader}>
              <ThemedText type="smallBold" style={styles.tableName}>
                {selectedTable.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {selectedTable.rows.length} filas
              </ThemedText>
            </View>

            <View style={styles.columns}>
              {selectedTable.columns.map((column) => (
                <View key={column.name} style={styles.columnPill}>
                  <ThemedText type="code">
                    {column.name}
                    {column.pk ? ' PK' : ''}
                  </ThemedText>
                </View>
              ))}
            </View>

            {selectedTable.rows.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Sin registros.
              </ThemedText>
            ) : (
              selectedTable.rows.map((row, index) => (
                <ThemedView key={`${selectedTable.name}-${index}`} style={styles.rowBox}>
                  <ThemedText type="smallBold">Fila {index + 1}</ThemedText>

                  {Object.entries(row).map(([key, value]) => (
                    <View key={key} style={styles.valueRow}>
                      <ThemedText type="code" themeColor="textSecondary" style={styles.valueKey}>
                        {key}
                      </ThemedText>
                      <ThemedText type="small" selectable style={styles.valueText}>
                        {formatValue(key, value)}
                      </ThemedText>
                    </View>
                  ))}
                </ThemedView>
              ))
            )}
          </ThemedView>
        ) : null}
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingTop: TopNavInset + Spacing.five,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  container: {
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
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
  restrictedCard: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    gap: Spacing.two,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  refreshButton: {
    minHeight: 42,
    minWidth: 96,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    backgroundColor: '#2d3d70',
  },
  refreshText: {
    color: '#ffffff',
  },
  disabled: {
    opacity: 0.7,
  },
  errorBox: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    backgroundColor: '#FFE8E5',
  },
  errorText: {
    color: '#9B1C1C',
  },
  selectorSection: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.three,
    gap: Spacing.two,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  selectorButton: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    backgroundColor: '#FBFCFE',
  },
  optionList: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
    backgroundColor: '#F8FAFC',
  },
  optionRow: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
  },
  optionRowActive: {
    backgroundColor: 'rgba(216, 90, 69, 0.18)',
  },
  tableSection: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.three,
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  tableName: {
    flexShrink: 1,
  },
  columns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  columnPill: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    backgroundColor: 'rgba(216, 90, 69, 0.18)',
  },
  rowBox: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
    backgroundColor: '#F7F9FC',
  },
  valueRow: {
    gap: Spacing.one,
  },
  valueKey: {
    flexShrink: 1,
  },
  valueText: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.82,
  },
});
