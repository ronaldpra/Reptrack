import { DarkTheme, type Theme } from 'expo-router';

import { colors } from './tokens';

/** React Navigation theme so native containers never flash a light background. */
export const navigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};
