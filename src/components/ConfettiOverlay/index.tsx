import React, {useEffect, useMemo} from 'react';
import {Dimensions, StyleSheet, View} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');
const CANNON_ORIGIN_X = SCREEN_WIDTH / 2;
const CANNON_ORIGIN_Y = SCREEN_HEIGHT - 36;
const CANNON_PEAK_MARGIN_TOP = 20;
const PIECE_COUNT = 80;
const DEFAULT_COLORS = ['#4CAF50', '#FF9800', '#2196F3', '#E91E63', '#9C27B0', '#FFEB3B', '#00BCD4'];

const pseudoRandom = (index: number, seed: number) => {
  const x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

type RainPieceConfig = {
  kind: 'rain';
  startX: number;
  drift: number;
  delay: number;
  duration: number;
  color: string;
  width: number;
  height: number;
  rotation: number;
};

type CannonPieceConfig = {
  kind: 'cannon';
  originX: number;
  originY: number;
  peakX: number;
  peakY: number;
  endX: number;
  endY: number;
  launchDuration: number;
  fallDuration: number;
  delay: number;
  color: string;
  width: number;
  height: number;
  rotationEnd: number;
};

type PieceConfig = RainPieceConfig | CannonPieceConfig;

function RainConfettiPiece({config}: {config: RainPieceConfig}) {
  const translateY = useSharedValue(-24);
  const translateX = useSharedValue(config.startX);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    translateY.value = withDelay(
      config.delay,
      withTiming(SCREEN_HEIGHT + 48, {duration: config.duration}),
    );
    translateX.value = withDelay(
      config.delay,
      withTiming(config.startX + config.drift, {duration: config.duration}),
    );
    rotate.value = withDelay(
      config.delay,
      withTiming(config.rotation, {duration: config.duration}),
    );
    opacity.value = withDelay(
      config.delay + config.duration * 0.75,
      withTiming(0, {duration: config.duration * 0.25}),
    );
  }, [config, opacity, rotate, translateX, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {translateX: translateX.value},
      {translateY: translateY.value},
      {rotate: `${rotate.value}deg`},
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        animatedStyle,
        {
          backgroundColor: config.color,
          width: config.width,
          height: config.height,
          borderRadius: config.width > 10 ? 2 : 1,
        },
      ]}
    />
  );
}

function CannonConfettiPiece({config}: {config: CannonPieceConfig}) {
  const translateX = useSharedValue(config.originX);
  const translateY = useSharedValue(config.originY);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const launchSpreadEase = Easing.out(Easing.quad);
    const launchRiseEase = Easing.out(Easing.cubic);
    const fallEase = Easing.in(Easing.quad);

    translateX.value = withDelay(
      config.delay,
      withSequence(
        withTiming(config.peakX, {
          duration: config.launchDuration,
          easing: launchSpreadEase,
        }),
        withTiming(config.endX, {
          duration: config.fallDuration,
          easing: Easing.inOut(Easing.quad),
        }),
      ),
    );

    translateY.value = withDelay(
      config.delay,
      withSequence(
        withTiming(config.peakY, {
          duration: config.launchDuration,
          easing: launchRiseEase,
        }),
        withTiming(config.endY, {
          duration: config.fallDuration,
          easing: fallEase,
        }),
      ),
    );

    rotate.value = withDelay(
      config.delay,
      withTiming(config.rotationEnd, {
        duration: config.launchDuration + config.fallDuration,
      }),
    );

    const fadeStart = config.delay + (config.launchDuration + config.fallDuration) * 0.82;
    opacity.value = withDelay(
      fadeStart,
      withTiming(0, {duration: 420}),
    );
  }, [config, opacity, rotate, translateX, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {translateX: translateX.value},
      {translateY: translateY.value},
      {rotate: `${rotate.value}deg`},
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        animatedStyle,
        {
          backgroundColor: config.color,
          width: config.width,
          height: config.height,
          borderRadius: config.width > 10 ? 2 : 1,
        },
      ]}
    />
  );
}

export type ConfettiVariant = 'cannon' | 'rain';

export type ConfettiOverlayProps = {
  visible: boolean;
  accentColor?: string;
  variant?: ConfettiVariant;
  onComplete?: () => void;
};

export function ConfettiOverlay({
  visible,
  accentColor,
  variant = 'cannon',
  onComplete,
}: ConfettiOverlayProps) {
  const colors = useMemo(() => {
    const palette = [...DEFAULT_COLORS];
    if (accentColor && !palette.includes(accentColor)) {
      palette.unshift(accentColor);
    }
    return palette;
  }, [accentColor]);

  const pieces = useMemo<PieceConfig[]>(() => {
    if (variant === 'rain') {
      return Array.from({length: PIECE_COUNT}, (_, index) => ({
        kind: 'rain' as const,
        startX: pseudoRandom(index, 1) * SCREEN_WIDTH,
        drift: (pseudoRandom(index, 2) - 0.5) * 140,
        delay: pseudoRandom(index, 3) * 400,
        duration: 2200 + pseudoRandom(index, 4) * 1200,
        color: colors[index % colors.length],
        width: 6 + Math.floor(pseudoRandom(index, 5) * 6),
        height: 10 + Math.floor(pseudoRandom(index, 6) * 8),
        rotation: (pseudoRandom(index, 7) - 0.5) * 720,
      }));
    }

    const maxRise = CANNON_ORIGIN_Y - CANNON_PEAK_MARGIN_TOP;

    return Array.from({length: PIECE_COUNT}, (_, index) => {
      const r1 = pseudoRandom(index, 1);
      const r2 = pseudoRandom(index, 2);
      const r3 = pseudoRandom(index, 3);
      const r4 = pseudoRandom(index, 4);
      const r5 = pseudoRandom(index, 5);
      const r6 = pseudoRandom(index, 6);

      // Single launch point; fan out so the burst covers the full width at the top.
      const baseAngle = (index / PIECE_COUNT - 0.5) * Math.PI * 0.92;
      const spreadAngle = baseAngle + (r1 - 0.5) * 0.35;
      const heightFactor = 0.78 + r2 * 0.22;
      const rise = maxRise * heightFactor;
      const horizontalReach = Math.tan(spreadAngle) * rise * 1.05;

      const originX = CANNON_ORIGIN_X;
      const originY = CANNON_ORIGIN_Y;
      let peakX = originX + horizontalReach;
      peakX = Math.max(8, Math.min(SCREEN_WIDTH - 8, peakX));
      const peakY = originY - rise;

      const fallDrift = (r3 - 0.5) * SCREEN_WIDTH * 0.38;
      const endX = Math.max(-24, Math.min(SCREEN_WIDTH + 24, peakX + fallDrift));
      const endY = SCREEN_HEIGHT + 56 + r4 * 32;

      const launchDuration = 520 + Math.floor(r2 * 380);
      const fallDuration = 1300 + Math.floor(r3 * 700);

      return {
        kind: 'cannon' as const,
        originX,
        originY,
        peakX,
        peakY,
        endX,
        endY,
        launchDuration,
        fallDuration,
        delay: Math.floor(r5 * 70),
        color: colors[index % colors.length],
        width: 6 + Math.floor(r6 * 7),
        height: 10 + Math.floor(pseudoRandom(index, 7) * 9),
        rotationEnd: (pseudoRandom(index, 8) - 0.5) * 900,
      };
    });
  }, [colors, variant]);

  useEffect(() => {
    if (!visible || !onComplete) {
      return;
    }
    const maxDuration =
      variant === 'cannon'
        ? Math.max(
            ...pieces.map(p =>
              p.kind === 'cannon'
                ? p.delay + p.launchDuration + p.fallDuration + 500
                : 0,
            ),
          )
        : Math.max(
            ...pieces.map(p =>
              p.kind === 'rain' ? p.delay + p.duration + 400 : 0,
            ),
          );
    const timer = setTimeout(onComplete, maxDuration);
    return () => clearTimeout(timer);
  }, [visible, onComplete, pieces, variant]);

  if (!visible) {
    return null;
  }

  return (
    <View style={styles.overlay} pointerEvents="none">
      {pieces.map((config, index) =>
        config.kind === 'cannon' ? (
          <CannonConfettiPiece key={`confetti-cannon-${index}`} config={config} />
        ) : (
          <RainConfettiPiece key={`confetti-rain-${index}`} config={config} />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    elevation: 999,
    overflow: 'hidden',
  },
  piece: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
