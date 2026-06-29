import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Image, Pressable, View, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

type TabIconName = 'home' | 'create' | 'user' | 'local';

export default function AppTabs() {
  const { user } = useAuth();
  const isAdmin = !!user?.permisoAdmin;
  const canCreateSolicitud = isAdmin || !!user?.permisoSolicitante;

  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton icon="home">Inicio</TabButton>
          </TabTrigger>
          {canCreateSolicitud ? (
            <TabTrigger name="crear-solicitud" href="/crear-solicitud" asChild>
              <TabButton icon="create">Crear</TabButton>
            </TabTrigger>
          ) : null}
          {isAdmin ? (
            <TabTrigger name="explore" href="/explore" asChild>
              <TabButton icon="user">Usuario</TabButton>
            </TabTrigger>
          ) : null}
          {isAdmin ? (
            <TabTrigger name="debug-db" href="/debug-db" asChild>
              <TabButton icon="local">Local</TabButton>
            </TabTrigger>
          ) : null}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  icon,
  isFocused,
  ...props
}: TabTriggerSlotProps & { icon: TabIconName }) {
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <View style={styles.tabButtonView}>
        <View style={[styles.iconShell, isFocused && styles.iconShellActive]}>
          <TabIcon name={icon} isFocused={!!isFocused} />
        </View>
        <ThemedText
          type="small"
          themeColor={isFocused ? 'text' : 'textSecondary'}
          style={[styles.tabText, isFocused && styles.tabTextActive]}>
          {children}
        </ThemedText>
      </View>
    </Pressable>
  );
}

function TabIcon({ isFocused, name }: { isFocused: boolean; name: TabIconName }) {
  const tintColor = isFocused ? '#ffffff' : '#667085';

  if (name === 'create') {
    return <ThemedText style={[styles.plusIcon, { color: tintColor }]}>+</ThemedText>;
  }

  const source =
    name === 'home'
      ? require('@/assets/images/tabIcons/home.png')
      : require('@/assets/images/tabIcons/explore.png');

  return <Image source={source} style={[styles.tabIconImage, { tintColor }]} />;
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        <View style={styles.actions}>{props.children}</View>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    zIndex: 10,
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    minHeight: 72,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    borderWidth: 1,
    borderColor: '#D8DEE8',
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    minHeight: 58,
    minWidth: 68,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  iconShell: {
    width: 52,
    height: 30,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconShellActive: {
    backgroundColor: '#2d3d70',
  },
  tabIconImage: {
    width: 19,
    height: 19,
    resizeMode: 'contain',
  },
  plusIcon: {
    fontSize: 27,
    lineHeight: 29,
    fontWeight: '800',
  },
  tabText: {
    fontSize: 12,
    lineHeight: 16,
  },
  tabTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
});
