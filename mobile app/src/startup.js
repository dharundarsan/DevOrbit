import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';

// Keep the OS launch screen until a branded React view has actually been laid out.
if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => {});
export function hideNativeSplash() {
  if (Platform.OS !== 'web') void SplashScreen.hideAsync().catch(() => {});
}

export function StartupSplash({ visible = true }) {
  const { width, height } = useWindowDimensions();
  const [mounted, setMounted] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(true);
  const rotation = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (!mounted || reduceMotion) return;
    const animation = Animated.parallel([
      Animated.loop(Animated.timing(rotation, { toValue: 1, duration: 4000, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])),
    ]);
    animation.start();
    return () => { animation.stop(); rotation.setValue(0); pulse.setValue(0); };
  }, [mounted, reduceMotion, rotation, pulse]);
  useEffect(() => {
    if (visible) { setMounted(true); opacity.setValue(1); return; }
    const animation = Animated.timing(opacity, { toValue: 0, duration: reduceMotion ? 0 : 220, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) setMounted(false); });
    return () => animation.stop();
  }, [visible, opacity, reduceMotion]);
  if (!mounted) return null;
  return <Animated.View testID="startup-splash" accessibilityRole="progressbar" accessibilityLabel="DevOrbit is opening your workspace" style={[styles.screen, { width, height, opacity }]}
    onLayout={hideNativeSplash}>
    <StatusBar style="light" />
    <LinearGradient colors={['#211335', '#110C1E', '#110C1E']} style={StyleSheet.absoluteFill} />
    <View style={styles.content}>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.halo, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.2, 0.45] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }] }]} />
        <View style={[styles.orbit, styles.outer]} />
        <Animated.View style={[styles.orbit, { transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}><View style={styles.satellite} /></Animated.View>
        <Image source={require('../assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors />
      </View>
      <Text style={styles.name}>DevOrbit</Text>
      <Text style={styles.tagline}>Learn. Practice. Build.</Text>
      <View style={styles.loading}><View style={styles.dot} /><Text style={styles.status}>Opening your workspace…</Text></View>
    </View>
    <Text style={styles.footer}>Your entire developer universe.</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  screen: { position: 'absolute', top: 0, left: 0, zIndex: 50, backgroundColor: '#110C1E', alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', paddingHorizontal: 24 },
  art: { width: 206, height: 206, alignItems: 'center', justifyContent: 'center', marginBottom: 26 },
  halo: { position: 'absolute', width: 156, height: 156, borderRadius: 78, backgroundColor: '#8052BC' },
  orbit: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: '#674687' },
  outer: { width: 206, height: 206, borderRadius: 103, borderColor: '#342341' },
  satellite: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: '#DFBAFF', top: -5, left: 89 },
  logo: { width: 106, height: 106, borderRadius: 27 },
  name: { color: '#FBF8FF', fontSize: 36, fontWeight: '800', letterSpacing: -1 },
  tagline: { color: '#C5B5D9', fontSize: 15, marginTop: 10, letterSpacing: 1 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 46 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#CCA1FF' },
  status: { fontSize: 13, color: '#C5B5D9' },
  footer: { position: 'absolute', bottom: '7%', color: '#A696BF', fontSize: 12, textAlign: 'center', paddingHorizontal: 20 },
});
