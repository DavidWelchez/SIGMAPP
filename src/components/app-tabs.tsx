import { Tabs } from 'expo-router';
import { Image, StyleSheet, View, useColorScheme } from 'react-native';
import type { ImageSourcePropType } from 'react-native';

import { Colors } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

type TabIconName = 'home' | 'create' | 'user' | 'local';

const TAB_ICON_SIZE = 24;

const tabIcons: Record<TabIconName, ImageSourcePropType> = {
  home: require('@/assets/images/tabIcons/home.png'),
  create: require('@/assets/images/tabIcons/create.png'),
  user: require('@/assets/images/tabIcons/explore.png'),
  local: require('@/assets/images/tabIcons/explore.png'),
};

export default function AppTabs() {
  const { user } = useAuth();
  const scheme = useColorScheme();
  const colors = Colors[scheme ?? 'light'];
  const isAdmin = !!user?.permisoAdmin;
  const canCreateSolicitud = isAdmin || !!user?.permisoSolicitante;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#111827',
        tabBarInactiveTintColor: '#7C8494',
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: [styles.tabBar, { backgroundColor: colors.background }],
        tabBarItemStyle: styles.tabBarItem,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} name="home" />,
        }}
      />

      <Tabs.Screen
        name="crear-solicitud"
        options={{
          href: canCreateSolicitud ? '/crear-solicitud' : null,
          title: 'Crear',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} name="create" />,
        }}
      />

      <Tabs.Screen
        name="explore"
        options={{
          href: isAdmin ? '/explore' : null,
          title: 'Usuario',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} name="user" />,
        }}
      />

      <Tabs.Screen
        name="debug-db"
        options={{
          href: isAdmin ? '/debug-db' : null,
          title: 'Local',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} name="local" />,
        }}
      />
    </Tabs>
  );
}

function TabIcon({ focused, name }: { focused: boolean; name: TabIconName }) {
  const tintColor = focused ? '#2d3d70' : '#7C8494';

  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapFocused]}>
      <Image source={tabIcons[name]} style={[styles.icon, { tintColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 84,
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabBarItem: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  iconWrap: {
    width: 76,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  iconWrapFocused: {
    backgroundColor: '#FFFFFF',
  },
  icon: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
    resizeMode: 'contain',
  },
});
