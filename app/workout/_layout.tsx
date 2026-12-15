import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function WorkoutLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        // Avoid losing the session view with an accidental swipe.
        gestureEnabled: false,
      }}
    />
  );
}
