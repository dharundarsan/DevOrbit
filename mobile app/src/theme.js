import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, useColorScheme, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useFonts } from 'expo-font';

const artwork = {
  brand: ['#7152B8', '#38215D'], brandInk: '#F4DEFF', brandBorder: '#9871CB',
  orbit: ['#805BB5', '#392258'], orbitInk: '#F0D6FF', orbitBorder: '#D5AFE9', orbitGlow: '#C08DF4',
  avatar: ['#8155AD', '#432A67'], avatarInk: '#FBF8FF', avatarBorder: '#9E7ACB', scrim: '#080412BA',
};

export const palettes = {
  dark: {
    ...artwork,
    bg: '#110C1E', panel: '#1C152D', raised: '#251B3A', edge: '#392A54', tab: '#170F24', pageTint: '#191028',
    text: '#FBF8FF', secondary: '#C5B5D9', faint: '#A696BF', accent: '#CCA1FF', accentSoft: '#3A2456', accentInk: '#241238', accentText: '#E9CCFF',
    controlBorder: '#584174', featuredBorder: '#65458C', selectedBorder: '#8D62BB',
    gold: '#FFD991', goldSurface: '#483454', danger: '#FFB6CB', dangerSurface: '#341B30', dangerBorder: '#75445E',
    primary: ['#ECDAFF', '#BB86F2'], hero: ['#392157', '#251837', '#1B122A'], heroBorder: '#56387B',
    art: '#1B112C', reel: '#302047', ring: '#B382ED70', spark: '#F3CCFF',
    progress: ['#A468F4', '#DFBAFF'], track: '#493762', chart: '#744B9D', code: '#EAE1FC', literal: '#FFD3A8', keyword: '#E1ABFF',
  },
  light: {
    ...artwork,
    bg: '#FFFFFF', panel: '#FCFAFF', raised: '#F3ECFC', edge: '#DED2EC', tab: '#FFFFFF', pageTint: '#F8F3FF',
    text: '#251835', secondary: '#524361', faint: '#6D5A7F', accent: '#682FA1', accentSoft: '#EDE0FC', accentInk: '#FFFFFF', accentText: '#5D278F',
    controlBorder: '#C8AEDF', featuredBorder: '#C5A7E1', selectedBorder: '#976ABE',
    gold: '#714407', goldSurface: '#F8E8D1', danger: '#9D2453', dangerSurface: '#FFF0F6', dangerBorder: '#E7AFC6',
    primary: ['#7839B5', '#602595'], hero: ['#ECDDFF', '#F4EBFF', '#FAF6FF'], heroBorder: '#D0B5EC',
    art: '#F1E7FC', reel: '#EEE0FE', ring: '#834DC58C', spark: '#9A59D3',
    progress: ['#65309F', '#9253CB'], track: '#E8DAF6', chart: '#AE83D3', code: '#292139', literal: '#854524', keyword: '#622F95',
  },
};

const key = 'devorbit-mobile.appearance.v1';
const preferences = ['system', 'light', 'dark'];
const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export const stitchPalettes = {
  dark: { ...palettes.dark, stitch: true, bg: '#15121B', panel: '#1D1A23', raised: '#211E27', edge: '#494454', tab: '#15121B', pageTint: '#15121B', text: '#E7E0ED', secondary: '#CBC3D7', faint: '#958EA0', accent: '#D0BCFF', accentSoft: '#513E7F', accentInk: '#3C0091', accentText: '#D0BCFF', controlBorder: '#494454', featuredBorder: '#706184', selectedBorder: '#D0BCFF', primary: ['#D0BCFF', '#D0BCFF'], progress: ['#D0BCFF', '#D0BCFF'], track: '#37333D' },
  light: { ...palettes.light, stitch: true, bg: '#FEF7FF', panel: '#F8F1FE', raised: '#F3EBF8', edge: '#CBC3D7', tab: '#FEF7FF', pageTint: '#FEF7FF', text: '#1D1A23', secondary: '#494454', accent: '#6B38D4', accentSoft: '#E8DEF8', accentInk: '#FFFFFF', accentText: '#6B38D4', primary: ['#6B38D4', '#6B38D4'], progress: ['#6B38D4', '#6B38D4'] },
};
export function StitchTheme({ children }) {
  const theme = useTheme();
  return <ThemeContext.Provider value={{ ...theme, color: stitchPalettes[theme.mode] }}>{children}</ThemeContext.Provider>;
}

export function ThemeProvider({ children }) {
  const [fontsLoaded, fontError] = useFonts({
    Geist: require('../../shared/assets/fonts/Geist-400.ttf'),
    GeistMedium: require('../../shared/assets/fonts/Geist-500.ttf'),
    GeistSemiBold: require('../../shared/assets/fonts/Geist-600.ttf'),
    GeistBold: require('../../shared/assets/fonts/Geist-700.ttf'),
    SpaceGrotesk: require('../../shared/assets/fonts/SpaceGrotesk-600.ttf'),
    MaterialSymbols: require('../../shared/assets/fonts/MaterialSymbols.ttf'),
    SpaceGroteskBold: require('../../shared/assets/fonts/SpaceGrotesk-700.ttf'),
    SpaceMono: require('../../shared/assets/fonts/SpaceMono-400.ttf'),
  });
  const system = useColorScheme();
  const [preference, setPreference] = useState(null);
  const systemMode = system === 'light' ? 'light' : 'dark';
  const mode = preference === 'system' ? systemMode : preference ?? 'dark';
  const color = palettes[mode];
  useEffect(() => {
    AsyncStorage.getItem(key).then(value => setPreference(preferences.includes(value) ? value : 'dark'), () => setPreference('dark'));
  }, []);
  useEffect(() => {
    if (preference) void setBackgroundColorAsync(color.bg).catch(() => {});
  }, [color.bg, preference]);
  const [reduceMotion, setReduced] = useState(null);
  const [systemReduced, setSystemReduced] = useState(null);
  const [reveal, setReveal] = useState(null);
  const { width, height } = useWindowDimensions();
  const motionKey = 'devorbit-mobile.reduce-motion.v1';
  useEffect(() => {
    AsyncStorage.getItem(motionKey).then(value => setReduced(value === '1')).catch(() => setReduced(false));
    if (Platform.OS === 'web') {
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setSystemReduced(media.matches);
      update();
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    AccessibilityInfo.isReduceMotionEnabled().then(setSystemReduced).catch(() => setSystemReduced(true));
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduced);
    return () => listener.remove();
  }, []);
  const saveMotion = async value => {
    await AsyncStorage.setItem(motionKey, value ? '1' : '0');
    setReduced(value);
  };
  const savePreference = async (value, point) => {
    if (!preferences.includes(value)) return;
    await AsyncStorage.setItem(key, value);
    const next = value === 'system' ? systemMode : value;
    if (next !== mode && point && !reduceMotion && !systemReduced) {
      const x = point.pageX ?? width / 2;
      const y = point.pageY ?? height / 2;
      const radius = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y)));
      const scale = new Animated.Value(0);
      const fade = new Animated.Value(1);
      const driver = { useNativeDriver: Platform.OS !== 'web' };
      setReveal({ left: x - radius, top: y - radius, width: radius * 2, height: radius * 2,
        borderRadius: radius, transform: [{ scale }], opacity: fade, backgroundColor: stitchPalettes[next].bg });
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => Animated.timing(scale, { ...driver, toValue: 1, duration: 155 }).start(resolve));
      Animated.timing(fade, { ...driver, toValue: 0, duration: 65 }).start(() => setReveal(current => current?.opacity === fade ? null : current));
    }
    setPreference(value);
  };
  // Keep the native launch surface until the first themed frame can be painted.
  if (!preference || (!fontsLoaded && !fontError) || reduceMotion === null || systemReduced === null) return null;
  return <ThemeContext.Provider value={{ color, mode, systemMode, preference, savePreference, reduceMotion, systemReduced, saveMotion }}>
    {children}
    {reveal && <Animated.View testID="theme-reveal" pointerEvents="none" style={[{ position: 'absolute', zIndex: 1000 }, reveal]} />}
  </ThemeContext.Provider>;
}
