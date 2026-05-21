import {Platform, Dimensions} from 'react-native';

const {width, height} = Dimensions.get('window');

/** Standard phones (e.g. iPhone 13/14/15 at 390pt) */
const isCompactWidth = width < 414;
const isSmallDevice = width < 360 || height < 640;

const getScaleFactor = (): number => {
  if (Platform.OS === 'android') {
    if (isSmallDevice) return 0.85;
    if (isCompactWidth) return 0.9;
    return 0.95;
  }
  if (isSmallDevice) return 0.88;
  if (isCompactWidth) return 0.92;
  return 1;
};

const scaleFactor = getScaleFactor();

const scaledSize = (size: number): number => Math.round(size * scaleFactor);

const lineHeightFor = (fontSize: number, ratio = 1.3): number =>
  Math.round(fontSize * ratio);

const makeType = (
  iosBase: number,
  androidBase: number,
  fontWeight: '400' | '500' | '600' | '700',
  lineHeightRatio = 1.3,
) => {
  const base = Platform.OS === 'ios' ? iosBase : androidBase;
  const fontSize = scaledSize(base);
  return {
    fontSize,
    fontWeight,
    lineHeight: lineHeightFor(fontSize, lineHeightRatio),
  };
};

/**
 * Centralized typography system — scales on iOS and Android by screen size.
 * Use `screenTitle` for in-screen page headings (Friends, Add Expense, etc.).
 */
export const typography = {
  /** Page / list screen headings */
  screenTitle: makeType(20, 18, '600', 1.25),
  h1: makeType(28, 24, '700', 1.25),
  h2: makeType(22, 19, '600', 1.3),
  h3: makeType(18, 16, '600', 1.35),
  body: makeType(16, 14, '400', 1.5),
  bodySmall: makeType(14, 12, '400', 1.45),
  caption: makeType(12, 11, '400', 1.4),
  captionSmall: makeType(11, 10, '400', 1.35),
  button: makeType(16, 14, '600', 1.5),
  buttonSmall: makeType(14, 12, '600', 1.45),
  large: makeType(24, 20, '700', 1.3),
  medium: makeType(18, 16, '500', 1.4),
};

/**
 * Centralized spacing system
 */
export const spacing = {
  xs: Platform.select({
    ios: 4,
    android: 3,
  }),
  sm: Platform.select({
    ios: 8,
    android: 6,
  }),
  md: Platform.select({
    ios: 12,
    android: 10,
  }),
  lg: Platform.select({
    ios: 16,
    android: 14,
  }),
  xl: Platform.select({
    ios: 20,
    android: 18,
  }),
  xxl: Platform.select({
    ios: 24,
    android: 20,
  }),
  xxxl: Platform.select({
    ios: 32,
    android: 28,
  }),
};

/** Tighter margin below page title blocks */
export const pageTitleSpacing = {
  marginBottom: spacing.lg,
};

/**
 * Android-specific text properties
 */
export const androidTextProps = {
  includeFontPadding: false,
  textAlignVertical: 'center' as const,
};
