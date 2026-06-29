import { useCallback, useState } from 'react';
import { Link } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopNavInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { loadSolicitudesForUser } from '@/services/solicitudes-api';
import type { SolicitudListItem } from '@/types/solicitudes';

function formatDate(value: string) {
  if (!value) {
    return 'Sin fecha';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function getEditableLocalId(id: string) {
  return id.startsWith('local-') ? id.slice('local-'.length) : id;
}

export default function HomeScreen() {
  const { logout, user } = useAuth();
  const [solicitudes, setSolicitudes] = useState<SolicitudListItem[]>([]);
  const [message, setMessage] = useState('Cargando solicitudes...');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLogoutConfirmVisible, setIsLogoutConfirmVisible] = useState(false);

  const loadSolicitudes = useCallback(async () => {
    if (!user) {
      return;
    }

    setIsLoading(true);

    try {
      const result = await loadSolicitudesForUser(user.nickName);
      setSolicitudes(result.solicitudes);
      setMessage(result.message);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'No se pudieron cargar las solicitudes.';
      setMessage(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const refreshSolicitudes = useCallback(async () => {
    setIsRefreshing(true);

    try {
      await loadSolicitudes();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadSolicitudes]);

  useFocusEffect(
    useCallback(() => {
      const timeout = setTimeout(() => {
        loadSolicitudes();
      }, 0);

      return () => {
        clearTimeout(timeout);
      };
    }, [loadSolicitudes]),
  );

  return (
    <ThemedView style={styles.container}>
      <Modal
        animationType="fade"
        transparent
        visible={isLogoutConfirmVisible}
        onRequestClose={() => setIsLogoutConfirmVisible(false)}>
        <View style={styles.modalOverlay}>
          <ThemedView type="backgroundElement" style={styles.confirmCard}>
            <ThemedText type="subtitle" style={styles.confirmTitle}>
              Cerrar sesion
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.confirmMessage}>
              Se cerrara la sesion en este dispositivo. Podras volver a ingresar con tu usuario.
            </ThemedText>

            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setIsLogoutConfirmVisible(false)}
                style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold">Cancelar</ThemedText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsLogoutConfirmVisible(false);
                  logout();
                }}
                style={({ pressed }) => [styles.confirmLogoutButton, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={styles.actionText}>
                  Cerrar sesion
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </View>
      </Modal>

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={refreshSolicitudes}
              tintColor="#D85A45"
              colors={['#D85A45']}
            />
          }>
          <ThemedView type="backgroundElement" style={styles.header}>
            <View style={styles.headerTop}>
              <View style={styles.headerActions}>
                <Pressable
                  disabled={isLoading}
                  onPress={loadSolicitudes}
                  accessibilityLabel="Refrescar solicitudes"
                  style={({ pressed }) => [
                    styles.refresh,
                    pressed && styles.pressed,
                    isLoading && styles.disabled,
                  ]}>
                  {isLoading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <ThemedText type="subtitle" style={styles.actionIconFallback}>
                      {'\u21bb'}
                    </ThemedText>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => setIsLogoutConfirmVisible(true)}
                  accessibilityLabel="Cerrar sesion"
                  style={({ pressed }) => [styles.logoutIconButton, pressed && styles.pressed]}>
                  <ThemedText type="subtitle" style={styles.actionIconFallback}>
                    {'\u23fb'}
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            <View style={styles.headerText}>
              <ThemedText type="subtitle" style={styles.title}>
                Solicitudes de {user?.nombre || user?.nickName}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.subtitle} selectable>
                {message}
              </ThemedText>
            </View>
          </ThemedView>

          {isLoading && solicitudes.length === 0 ? (
            <ThemedView type="backgroundElement" style={styles.emptyState}>
              <ActivityIndicator />
              <ThemedText themeColor="textSecondary">Buscando solicitudes...</ThemedText>
            </ThemedView>
          ) : solicitudes.length === 0 ? (
            <ThemedView type="backgroundElement" style={styles.emptyState}>
              <ThemedText type="smallBold">Sin solicitudes</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Cuando crees una solicitud, aparecera aqui aunque quede pendiente en modo local.
              </ThemedText>
            </ThemedView>
          ) : (
            <View style={styles.requestList}>
              {solicitudes.map((solicitud) => (
                <ThemedView
                  key={solicitud.id}
                  type="backgroundElement"
                  style={[
                    styles.requestCard,
                    solicitud.source === 'local' && styles.localRequestCard,
                  ]}>
                  <View style={styles.requestHeader}>
                    <View style={styles.requestTitleGroup}>
                      <ThemedText type="smallBold" style={styles.requestTitle}>
                        {solicitud.title}
                      </ThemedText>
                      <ThemedText type="smallBold" style={styles.stateText}>
                        {solicitud.estado}
                      </ThemedText>
                    </View>

                    <View style={styles.badgeGroup}>
                      <View
                        style={[
                          styles.badge,
                          solicitud.source === 'local' ? styles.localBadge : styles.apiBadge,
                        ]}>
                        <ThemedText type="smallBold" style={styles.badgeText}>
                          {solicitud.source === 'local' ? 'Local' : 'SIGMA'}
                        </ThemedText>
                      </View>
                    </View>
                  </View>

                  <View style={styles.infoGrid}>
                    <View style={styles.infoChip}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Fecha
                      </ThemedText>
                      <ThemedText type="smallBold">{formatDate(solicitud.fechaRegistro)}</ThemedText>
                    </View>

                    <View style={styles.infoChip}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Centro
                      </ThemedText>
                      <ThemedText type="smallBold" style={styles.infoValue}>
                        {solicitud.centroCostos || 'Sin centro'}
                      </ThemedText>
                    </View>

                    <View style={styles.infoChip}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Zona
                      </ThemedText>
                      <ThemedText type="smallBold" style={styles.infoValue}>
                        {solicitud.zona || 'Sin zona'}
                      </ThemedText>
                    </View>
                  </View>

                  {solicitud.detalles ? (
                    <ThemedView type="backgroundSelected" style={styles.noteBox}>
                      <ThemedText type="small" themeColor="textSecondary">
                        {solicitud.detalles}
                      </ThemedText>
                    </ThemedView>
                  ) : null}

                  {solicitud.localError ? (
                    <ThemedView type="backgroundSelected" style={styles.localError}>
                      <ThemedText type="small" selectable>
                        Ultimo intento: {solicitud.localError}
                      </ThemedText>
                    </ThemedView>
                  ) : null}

                  {solicitud.source === 'local' ? (
                    <View style={styles.localActions}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Esta solicitud esta guardada en modo local y se puede editar antes de sincronizar.
                      </ThemedText>

                      <Link
                        href={{
                          pathname: '/crear-solicitud',
                          params: { localId: getEditableLocalId(solicitud.id) },
                        }}
                        asChild>
                        <Pressable
                          style={({ pressed }) => [
                            styles.editButton,
                            pressed && styles.pressed,
                          ]}>
                          <ThemedText type="smallBold" style={styles.editButtonText}>
                            Editar local
                          </ThemedText>
                        </Pressable>
                      </Link>
                    </View>
                  ) : null}
                </ThemedView>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 28,
    elevation: 4,
  },
  confirmTitle: {
    textAlign: 'center',
  },
  confirmMessage: {
    textAlign: 'center',
    lineHeight: 22,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  cancelButton: {
    minHeight: 44,
    flex: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2F7',
  },
  confirmLogoutButton: {
    minHeight: 44,
    flex: 1,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9B1C1C',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: TopNavInset + Spacing.five,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.four,
  },
  header: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 3,
  },
  headerTop: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  headerText: {
    gap: Spacing.one,
  },
  title: {
    lineHeight: 40,
  },
  subtitle: {
    maxWidth: 560,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  refresh: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(49, 80, 165, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3150A5',
  },
  actionIconFallback: {
    color: '#ffffff',
    lineHeight: 26,
  },
  logoutIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(52, 64, 84, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#344054',
  },
  actionText: {
    color: '#ffffff',
  },
  disabled: {
    opacity: 0.7,
  },
  emptyState: {
    minHeight: 150,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2,
  },
  requestList: {
    gap: Spacing.three,
  },
  requestCard: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    padding: Spacing.four,
    gap: Spacing.three,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
  },
  localRequestCard: {
    borderWidth: 1,
    borderColor: '#D85A45',
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  requestTitleGroup: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
  requestTitle: {
    flexShrink: 1,
    fontSize: 17,
  },
  stateText: {
    color: '#D85A45',
  },
  badgeGroup: {
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  badge: {
    minHeight: 30,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apiBadge: {
    backgroundColor: '#2d3d70',
  },
  localBadge: {
    backgroundColor: '#D85A45',
  },
  badgeText: {
    color: '#ffffff',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  infoChip: {
    flexGrow: 1,
    flexBasis: 150,
    minHeight: 64,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
    borderWidth: 1,
    borderColor: '#E4E9F2',
    backgroundColor: '#F7F9FC',
  },
  infoValue: {
    flexShrink: 1,
  },
  noteBox: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
  },
  localError: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
  },
  localActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
    borderTopWidth: 1,
    borderTopColor: 'rgba(16, 24, 40, 0.10)',
    paddingTop: Spacing.two,
  },
  editButton: {
    minHeight: 40,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D85A45',
  },
  editButtonText: {
    color: '#ffffff',
  },
  pressed: {
    opacity: 0.8,
  },
});
