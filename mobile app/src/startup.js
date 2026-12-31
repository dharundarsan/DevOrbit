import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { frames, launchDuration, layers, logoPath, momentum } from '../../shared/momentum.js';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => {});
export function hideNativeSplash() {
  if (Platform.OS !== 'web') void SplashScreen.hideAsync().catch(() => {});
}

export function MomentumMark({ width, color }) {
  return <Svg width={width} height={width * .72} viewBox="0 0 100 72" accessible={false}>
    <Path d={logoPath} fill={color} />
  </Svg>;
}

const inputRange = frames.map(frame => frame.offset);
const driver = { useNativeDriver: Platform.OS !== 'web' };

export function StartupSplash({ visible, mode, reduced, failed }) {
  const { width, height } = useWindowDimensions();
  const unit = Math.min(width, height, 520) / 100;
  const size = unit * 25;
  const colors = momentum[mode];
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [finished, setFinished] = useState(reduced);
  const [mounted, setMounted] = useState(true);
  const motion = useMemo(() => {
    const value = fn => progress.interpolate({ inputRange, outputRange: frames.map(fn) });
    return {
      mark: { transform: [{ translateY: value(f => -7.2 * unit * f.shift) }] },
      title: { opacity: value(f => f.title), transform: [
        { translateY: value(f => unit * (11.2 + 3 * (1 - f.title))) },
      ] },
      parts: layers.map(({ name }) => ({
        opacity: value(f => f[name].opacity ?? 1),
        transform: [
          { translateX: value(f => size * f[name].x / 100) },
          { translateY: value(f => size * f[name].y / 100) },
          { scale: value(f => f[name].scale ?? 1) },
        ],
      })),
    };
  }, [progress, size, unit]);

  useEffect(() => {
    if (finished) return;
    if (reduced) {
      progress.setValue(1);
      setFinished(true);
      return;
    }
    const animation = Animated.timing(progress, { ...driver, toValue: 1, duration: launchDuration, easing: Easing.linear });
    animation.start(result => { if (result.finished) setFinished(true); });
    // A suspended animation clock must not keep the workspace covered.
    const timeout = setTimeout(() => {
      progress.setValue(1);
      setFinished(true);
    }, launchDuration + 150);
    return () => { clearTimeout(timeout); animation.stop(); };
  }, [progress, finished, reduced]);
  useEffect(() => {
    if (visible) {
      opacity.setValue(1);
      setMounted(true);
      return;
    }
    if (!finished) return;
    if (reduced || Platform.OS === 'web') {
      setMounted(false);
      return;
    }
    const fade = Animated.timing(opacity, { ...driver, toValue: 0, duration: 120 });
    fade.start(result => { if (result.finished) setMounted(false); });
    return () => fade.stop();
  }, [visible, finished, reduced, opacity]);
  if (!mounted || failed) return null;
  return <Animated.View testID="startup-splash" accessible accessibilityRole="progressbar"
    accessibilityLabel="DevOrbit is opening your workspace" accessibilityViewIsModal
    style={[StyleSheet.absoluteFill, styles.center, { zIndex: 50, backgroundColor: colors.background, opacity }]}>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    <Animated.View style={[{ width: size, height: size * .72 }, motion.mark]}>
      {finished ? <MomentumMark width={size} color={colors.mark} /> : layers.map(({ name, path }, index) =>
        <Animated.View key={name} style={[StyleSheet.absoluteFill, motion.parts[index]]}>
          <Svg width={size} height={size * .72} viewBox="0 0 100 72" accessible={false}>
            <Path d={path} fill={name === 'arrow' ? colors.background : colors.mark} />
          </Svg>
        </Animated.View>)}
    </Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, styles.center, motion.title]}>
      <Text allowFontScaling={false} style={{ color: colors.ink, fontFamily: 'SpaceGroteskBold',
        fontSize: unit * 9.4, letterSpacing: -unit * .44, includeFontPadding: false }}>DevOrbit</Text>
    </Animated.View>
  </Animated.View>;
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
