import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopNavInset } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

const permissionLabels = [
  ['permisoAdmin', 'Admin'],
  ['permisoSolicitante', 'Solicitante'],
  ['permisoAprobador', 'Aprobador'],
  ['permisoCobrador', 'Cobrador'],
  ['permisoReportes', 'Reportes'],
  ['permisoSolicitudes', 'Solicitudes'],
  ['permisoAdminCatalogo', 'Catalogos'],
  ['permisoValidar', 'Validar'],
  ['permisoPresupuesto', 'Presupuesto'],
  ['permisoContratos', 'Contratos'],
  ['permisoTipoSolicitud', 'Tipos de solicitud'],
  ['permisoTipoContrato', 'Tipos de contrato'],
] as const;

export default function UserScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const { user } = useAuth();
  const theme = useTheme();
  const insets = {
    ...safeAreaInsets,
    bottom: safeAreaInsets.bottom + BottomTabInset + Spacing.three,
  };
  const hasAdminAccess = !!user?.permisoAdmin;

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }]}
      contentInset={insets}
      contentContainerStyle={styles.contentContainer}>
      <ThemedView style={styles.container}>
        <View style={styles.titleContainer}>
          <ThemedText type="subtitle">
            {hasAdminAccess ? 'Usuario' : 'Acceso restringido'}
          </ThemedText>
          <ThemedText themeColor="textSecondary">
            {hasAdminAccess
              ? user?.correo || 'Sin correo'
              : 'Esta pantalla requiere permisos de administrador'}
          </ThemedText>
        </View>

        {hasAdminAccess ? (
          <View style={styles.sectionsWrapper}>
            <ThemedView type="backgroundElement" style={styles.profileSection}>
              <InfoRow label="Nombre" value={user?.nombre || '-'} />
              <InfoRow label="NickName" value={user?.nickName || '-'} />
              <InfoRow label="Proveedor" value={String(user?.proveedor ?? 0)} />
            </ThemedView>

            <View style={styles.permissions}>
              {permissionLabels.map(([key, label]) => {
                const enabled = !!user?.[key];

                return (
                  <ThemedView
                    key={key}
                    type={enabled ? 'backgroundSelected' : 'backgroundElement'}
                    style={styles.permissionItem}>
                    <View
                      style={[
                        styles.permissionDot,
                        enabled ? styles.dotEnabled : styles.dotDisabled,
                      ]}
                    />
                    <ThemedText type="smallBold">{label}</ThemedText>
                  </ThemedView>
                );
              })}
            </View>
          </View>
        ) : (
          <ThemedView type="backgroundElement" style={styles.restrictedCard}>
            <ThemedText type="smallBold">No tienes permisos para ver esta seccion.</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Solicita a un administrador que active el permiso correspondiente en SIGMA.
            </ThemedText>
          </ThemedView>
        )}
      </ThemedView>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.infoValue}>
        {value}
      </ThemedText>
    </View>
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
  titleContainer: {
    gap: Spacing.one,
  },
  sectionsWrapper: {
    gap: Spacing.four,
  },
  profileSection: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  restrictedCard: {
    borderRadius: Spacing.two,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  infoRow: {
    gap: Spacing.one,
  },
  infoValue: {
    flexShrink: 1,
  },
  permissions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  permissionItem: {
    minHeight: 42,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  permissionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotEnabled: {
    backgroundColor: '#2d3d70',
  },
  dotDisabled: {
    backgroundColor: '#8B949E',
  },
});
