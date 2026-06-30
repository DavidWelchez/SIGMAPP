import { Icon, Label, NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function AppTabs() {
  const { user } = useAuth();
  const scheme = useColorScheme();
  const colors = Colors[scheme ?? 'light'];
  const isAdmin = !!user?.permisoAdmin;
  const canCreateSolicitud = isAdmin || !!user?.permisoSolicitante;

  return (
    <NativeTabs
      backgroundColor={colors.background}
      iconColor={{ default: '#7C8494', selected: '#2d3d70' }}
      indicatorColor="#FFFFFF"
      labelStyle={{
        default: { color: '#7C8494' },
        selected: { color: '#111827' },
      }}
      tintColor="#2d3d70">
      <NativeTabs.Trigger name="index">
        <Label>Inicio</Label>
        <Icon
          src={{
            default: require('@/assets/images/tabIcons/home-default.png'),
            selected: require('@/assets/images/tabIcons/home-selected.png'),
          }}
        />
      </NativeTabs.Trigger>

      {canCreateSolicitud ? (
        <NativeTabs.Trigger name="crear-solicitud">
          <Label>Crear</Label>
          <Icon
            src={{
              default: require('@/assets/images/tabIcons/create-default.png'),
              selected: require('@/assets/images/tabIcons/create-selected.png'),
            }}
          />
        </NativeTabs.Trigger>
      ) : null}

      {isAdmin ? (
        <NativeTabs.Trigger name="explore">
          <Label>Usuario</Label>
          <Icon src={require('@/assets/images/tabIcons/explore.png')} />
        </NativeTabs.Trigger>
      ) : null}

      {isAdmin ? (
        <NativeTabs.Trigger name="debug-db">
          <Label>Local</Label>
          <Icon src={require('@/assets/images/tabIcons/explore.png')} />
        </NativeTabs.Trigger>
      ) : null}
    </NativeTabs>
  );
}
