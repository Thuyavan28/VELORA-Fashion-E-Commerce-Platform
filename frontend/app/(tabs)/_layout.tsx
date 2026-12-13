import { Tabs } from 'expo-router';
import { MobileTabs } from '../../components/common/Navigation';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotion } from 'react-native-reanimated';
export default function TabLayout() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        animation: reduced ? 'none' : 'fade',
      }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <MobileTabs
          index={state.index}
          select={(i) => {
            const route = state.routes[i];
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (i !== state.index && !event.defaultPrevented) navigateToTab(route.key);
          }}
        />
      )}
    >
      {['index', 'categories', 'wishlist', 'bag', 'profile'].map((name) => (
        <Tabs.Screen name={name} key={name} />
      ))}
    </Tabs>
  );
}
