
const palette = {
  navy: '#071D34',
  navyLight: '#0A2640',
  emerald: '#4ADE80',
  emeraldDark: '#059669',
  blue: '#0EA5E9',
  white: '#FFFFFF',
  offWhite: '#F8FAFC',
  text: '#1E293B',
  secondary: '#64748B',
  border: '#E2E8F0',
  muted: '#94A3B8',
  surface: '#FFFFFF',
  background: '#F8FAFC',
  danger: '#EF4444',
};

const Colors = {
  light: {
    ...palette,
    text: palette.text,
    background: palette.background,
    tint: palette.emeraldDark,
    tabIconDefault: palette.secondary,
    tabIconSelected: palette.emeraldDark,
  },
  dark: {
    ...palette,
    text: palette.white,
    background: palette.navy,
    tint: palette.emerald,
    tabIconDefault: palette.muted,
    tabIconSelected: palette.emerald,
  },
};

export { palette };
export default Colors;
