/**
 * Design tokens. Dark-only by design: the app is used in gyms with variable lighting
 * and a single theme keeps contrast predictable.
 */

export const colors = {
  /** App background. */
  bg: '#0A0A0B',
  /** Cards, tab bar. */
  surface: '#141416',
  /** Nested cards, inputs. */
  surface2: '#1C1C1F',
  /** Pressed states, chips. */
  surface3: '#26262A',
  border: '#2A2A2F',
  borderStrong: '#3A3A40',

  text: '#F5F5F7',
  textMuted: '#A1A1AA',
  textFaint: '#6B6B73',

  accent: '#C6F432',
  accentPressed: '#A8D61A',
  accentSoft: 'rgba(198, 244, 50, 0.14)',
  onAccent: '#0A0A0B',

  danger: '#FF5A5F',
  dangerSoft: 'rgba(255, 90, 95, 0.14)',
  warning: '#FFB020',
  warningSoft: 'rgba(255, 176, 32, 0.14)',
  info: '#5AC8FA',
  infoSoft: 'rgba(90, 200, 250, 0.14)',

  overlay: 'rgba(0, 0, 0, 0.6)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target; gym use means sweaty hands, so larger than the 48dp guideline. */
export const touch = {
  min: 48,
  large: 56,
} as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 0.2 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  /** Big tabular numbers for stats and set inputs. */
  number: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
} as const;

export type TypographyVariant = keyof typeof typography;
export type ColorToken = keyof typeof colors;
