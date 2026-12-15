import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSQLiteContext } from 'expo-sqlite';
import { ChartLine, ClipboardList, Dumbbell, House, User } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { getInProgressWorkoutId } from '@/repositories/workouts';
import { haptics } from '@/services/haptics';
import { colors, radius } from '@/theme';

const ICON_SIZE = 24;

/** Once per app launch: reopen a session left in progress (crash, kill, reboot). */
let resumeChecked = false;

export default function TabsLayout() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (resumeChecked) return;
    resumeChecked = true;
    getInProgressWorkoutId(db)
      .then((id) => {
        if (id) router.push('/workout/active');
      })
      .catch(() => {});
  }, [db]);

  return (
    <Tabs
      screenListeners={{ tabPress: () => haptics.tap() }}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarHideOnKeyboard: true,
        tabBarStyle: styles.bar,
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color }) => <House size={ICON_SIZE} color={color} />,
        }}
      />
      <Tabs.Screen
        name="routines"
        options={{
          title: 'Rutinas',
          popToTopOnBlur: true,
          tabBarIcon: ({ color }) => <ClipboardList size={ICON_SIZE} color={color} />,
        }}
      />
      <Tabs.Screen
        name="train"
        options={{
          title: 'Entrenar',
          tabBarIcon: ({ focused }) => (
            <View style={[styles.trainIcon, focused && styles.trainIconFocused]}>
              <Dumbbell size={22} color={colors.onAccent} strokeWidth={2.4} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progreso',
          popToTopOnBlur: true,
          tabBarIcon: ({ color }) => <ChartLine size={ICON_SIZE} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          popToTopOnBlur: true,
          tabBarIcon: ({ color }) => <User size={ICON_SIZE} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  label: { fontSize: 11, fontWeight: '600' },
  trainIcon: {
    width: 44,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trainIconFocused: { backgroundColor: colors.accent },
});
