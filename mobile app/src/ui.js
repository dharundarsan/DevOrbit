import { MomentumMark } from './startup';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { useWorkspace } from './state';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Icons from 'lucide-react-native';
import { palettes, stitchPalettes, StitchTheme, useTheme } from './theme';

function useUI() {
  const { mode, color } = useTheme();
  return { color, mode, styles: color.stitch ? stitchStyles[mode] : themedStyles[mode] };
}

const iconMap = {
  offline: Icons.CloudOff, server: Icons.ServerCrash, list: Icons.List, bolt: Icons.Zap, archive: Icons.Archive, home: Icons.House, learn: Icons.BookOpen, practice: Icons.CodeXml, review: Icons.Layers, profile: Icons.UserRound,
  orbit: Icons.Orbit, back: Icons.ChevronLeft, next: Icons.ChevronRight, down: Icons.ChevronDown, arrow: Icons.ArrowRight,
  search: Icons.Search, bell: Icons.Bell, plus: Icons.Plus, check: Icons.Check, circle: Icons.Circle, done: Icons.CircleCheck,
  plan: Icons.CalendarDays, book: Icons.BookOpen, tray: Icons.Inbox, watch: Icons.Play, pen: Icons.NotebookPen,
  fire: Icons.Flame, time: Icons.Clock3, feed: Icons.Newspaper, map: Icons.Route, library: Icons.LibraryBig,
  repo: Icons.GitBranch, mentor: Icons.Sparkles, people: Icons.UsersRound, close: Icons.X, save: Icons.Bookmark,
  share: Icons.Share2, heart: Icons.Heart, link: Icons.Link2, external: Icons.ExternalLink, show: Icons.Eye, hide: Icons.EyeOff,
  code: Icons.CodeXml, terminal: Icons.Terminal, clip: Icons.ClipboardList, filter: Icons.SlidersHorizontal,
  settings: Icons.Settings2, trophy: Icons.Trophy, battle: Icons.Swords, bug: Icons.Bug, design: Icons.Network,
  shield: Icons.ShieldCheck, star: Icons.Star, alert: Icons.CircleAlert, history: Icons.History,
  chart: Icons.ChartNoAxesColumnIncreasing, work: Icons.Hammer, pin: Icons.Pin, dots: Icons.Ellipsis,
  upload: Icons.Upload, download: Icons.Download, repeat: Icons.RefreshCw, mail: Icons.Mail, logOut: Icons.LogOut,
  lock: Icons.LockKeyhole, trash: Icons.Trash2, folder: Icons.Folder, copy: Icons.Copy, flag: Icons.Flag,
  phone: Icons.Smartphone, sun: Icons.Sun, moon: Icons.Moon, desktop: Icons.Monitor,
};

export const Icon = ({ name, size = 20, tint, ...rest }) => {
  const { color } = useTheme();
  const Component = iconMap[name] ?? Icons.Circle;
  return <Component size={size} color={tint ?? color.accent} strokeWidth={1.9} accessible={false} {...rest} />;
};

export function Brand({ small = false }) {
  const { color, styles } = useUI();
  return <View style={styles.brand}>
    <MomentumMark width={small ? 34 : 42} color={color.accent} />
    <Text style={[styles.brandText, small && { fontSize: 20 }]}>DevOrbit</Text>
  </View>;
}

export function Body({ children, style, ...props }) {
  const { styles } = useUI();
  return <Text style={[styles.body, style]} {...props}>{children}</Text>;
}

export function Muted({ children, style, ...props }) {
  const { styles } = useUI();
  return <Text style={[styles.muted, style]} {...props}>{children}</Text>;
}

export function Label({ children, style }) {
  const { styles } = useUI();
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Title({ children, subtitle, label, compact = false, numberOfLines }) {
  const { styles } = useUI();
  return <View style={styles.titleBlock}>
    {label && <Label>{label}</Label>}
    <Text accessibilityRole="header" numberOfLines={numberOfLines} style={[styles.title, compact && styles.compactTitle]}>{children}</Text>
    {subtitle && <Muted style={styles.subtitle}>{subtitle}</Muted>}
  </View>;
}

export function IconButton({ name, label, onPress, selected = false }) {
  const { color, styles } = useUI();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, (pressed || selected) && styles.iconPressed]}>
    <Icon name={name} tint={selected ? color.accentText : color.secondary} />
  </Pressable>;
}

export function Button({ children, onPress, icon, variant = 'primary', disabled = false, busy = false, style, testID }) {
  const { color, styles } = useUI();
  const primary = variant === 'primary';
  const tint = primary ? color.accentInk : variant === 'danger' ? color.danger : color.text;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy}
    onPress={onPress} style={({ pressed }) => [styles.button, !primary && styles.buttonSecondary, variant === 'quiet' && styles.quiet,
      variant === 'danger' && styles.danger, (pressed || disabled || busy) && { opacity: disabled ? 0.45 : 0.78 }, style]}>
    {primary && <LinearGradient pointerEvents="none" colors={color.primary} style={StyleSheet.absoluteFill} />}
    {busy ? <ActivityIndicator color={tint} /> : icon && <Icon name={icon} size={18} tint={tint} />}
    <Text style={[styles.buttonText, { color: tint }]}>{children}</Text>
  </Pressable>;
}

export const Actions = ({ children }) => <View style={actionsStyle}>{children}</View>;

export const DesignPage = props => <StitchTheme><Page {...props} design /></StitchTheme>;

export const WorkspaceBarVisible = React.createContext(false);

export function Page({ children, navigation, backLabel = 'Back', title, trailing, main = false, dock, scroll = true, scrollRef, refresh, refreshing = false, design = false, surface, subtitle, titleStyle, contentStyle }) {
  const { color, styles } = useUI();
  const hasBar = React.useContext(WorkspaceBarVisible);
  const edges = main || hasBar ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right'];
  return <SafeAreaView style={[styles.page,surface&&{backgroundColor:surface}]} edges={edges}>
    {!surface&&<LinearGradient pointerEvents="none" colors={[color.pageTint, color.bg, color.bg]} locations={[0, 0.42, 1]} style={StyleSheet.absoluteFill} />}
    <View style={[styles.header,surface&&{backgroundColor:surface,borderBottomColor:'#494454'}]}>
      {main && !design ? <Brand small /> : <View style={styles.navStart}>
        {design && (!navigation || !navigation.canGoBack()) && <View style={{ marginRight: 8 }}><MomentumMark width={32} color={color.accent} /></View>}
        {navigation?.canGoBack() && <IconButton name="back" label={backLabel} onPress={() => navigation.goBack()} />}
        {subtitle?<View style={{flexShrink:1}}><Text accessibilityRole={design ? 'header' : undefined} numberOfLines={1} style={[styles.navTitle,titleStyle]}>{title}</Text><Text style={{fontFamily:'SpaceMono',fontSize:11,color:'#cbc3d7'}}>{subtitle}</Text></View>:<Text accessibilityRole={design ? 'header' : undefined} numberOfLines={1} style={[styles.navTitle,titleStyle]}>{title}</Text>}
      </View>}
      <View style={styles.headerActions}>{trailing}</View>
    </View>
    <KeyboardAvoidingView style={styles.expand} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, contentStyle]} showsVerticalScrollIndicator={false}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.accent} colors={[color.accent]} /> : undefined}>
        {children}
      </ScrollView> : <View style={styles.fixedContent}>{children}</View>}
      {dock && <View style={styles.dock}>{dock}</View>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function OrbitArt({ icon = 'practice', size = 140, emblem = true, style }) {
  const { color, styles } = useUI();
  return <View pointerEvents="none" accessible={false} style={[styles.orbit, { width: size, height: size }, style]}>
    {[0, 1, 2].map(i => <View key={i} style={[styles.ring, { width: size * (0.56 + i * 0.18), height: size * (0.31 + i * 0.10) }]} />)}
    <View style={[styles.spark, { top: size * 0.32, right: size * 0.10 }]} />
    <View style={[styles.spark, { width: 3, height: 3, bottom: size * 0.32, left: size * 0.12 }]} />
    {emblem && <LinearGradient colors={color.orbit} style={[styles.orbitBadge, { width: size * 0.40, height: size * 0.40, borderRadius: size * 0.12 }]}>
      <Icon name={icon} size={size * 0.22} tint={color.orbitInk} />
    </LinearGradient>}
  </View>;
}

export function Hero({ label, title, description, icon = 'practice', children }) {
  const { color, styles } = useUI();
  return <LinearGradient colors={color.hero} start={{ x: 1, y: 0 }} end={{ x: 0.08, y: 0.95 }} style={styles.hero}>
    <View style={styles.heroHead}>
      <View style={styles.heroCopy}>
        {label && <Label>{label}</Label>}
        <Text accessibilityRole="header" style={styles.heroTitle}>{title}</Text>
        {description && <Muted style={{ marginTop: 7 }}>{description}</Muted>}
      </View>
      <OrbitArt icon={icon} size={106} style={styles.heroArt} />
    </View>
    {children && <View style={styles.heroActions}>{children}</View>}
  </LinearGradient>;
}

export function Card({ children, style, emphasized }) {
  const { styles } = useUI();
  return <View style={[styles.card, emphasized && styles.emphasized, style]}>{children}</View>;
}
export function Section({ title, action, children }) {
  const { styles } = useUI();
  return <View style={styles.section}>
    {title && <View style={styles.sectionHead}><Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>{action}</View>}
    {children}
  </View>;
}

export function Pill({ children, tone = 'accent' }) {
  const { color, styles } = useUI();
  return <View style={[styles.pill, tone === 'gold' && { backgroundColor: color.goldSurface }]}>
    <Text style={[styles.pillText, tone === 'gold' && { color: color.gold }]}>{children}</Text>
  </View>;
}

export function Avatar({ name, large }) {
  const { color, styles } = useUI();
  return <LinearGradient colors={color.avatar} style={[styles.avatar, large && styles.avatarLarge]}>
    <Text style={[styles.avatarText, large && { fontSize: 24 }]}>{String(name ?? '?').trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('') || '?'}</Text>
  </LinearGradient>;
}

export function Row({ title, description, icon, avatar, trailing, onPress, selected, testID }) {
  const { color, styles } = useUI();
  const content = <>
    {avatar ? <Avatar name={avatar} /> : icon && <View style={styles.tile}><Icon name={icon} size={19} /></View>}
    <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text>{description ? <Muted style={styles.rowDescription}>{description}</Muted> : null}</View>
    {typeof trailing === 'string' ? <Pill>{trailing}</Pill> : trailing}
    {onPress && !trailing && <Icon name="next" size={17} tint={color.faint} />}
  </>;
  return onPress ? <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.row, (pressed || selected) && styles.rowActive]}>{content}</Pressable> : <View style={styles.row}>{content}</View>;
}

export function Segments({ items, value, onChange, label = 'Views' }) {
  const { color, styles } = useUI();
  return <View style={styles.segments} accessibilityLabel={label}>
    {items.map(item => {
      const [key, name] = Array.isArray(item) ? item : [item, item];
      const selected = key === value;
      return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(key)}
        style={({ pressed }) => [styles.segment, { flexBasis: `${Math.min(44, 92 / Math.min(items.length, 5))}%` }, selected && styles.segmentSelected, pressed && { opacity: 0.78 }]}>
        <Text style={[styles.segmentText, selected && { color: color.accentInk }]}>{name}</Text>
      </Pressable>;
    })}
  </View>;
}

export function Progress({ value, label = 'Progress' }) {
  const { color, styles } = useUI();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }} style={styles.progress}>
    <LinearGradient colors={color.progress} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.progressFill, { width: `${clamped}%` }]} />
  </View>;
}

export function Metrics({ items }) {
  const { styles } = useUI();
  return <View style={styles.metrics}>{items.map(([number, label]) => <View key={label} style={styles.metric}>
    <Text style={styles.number}>{number}</Text><Muted style={{ fontSize: 12 }}>{label}</Muted>
  </View>)}</View>;
}

export function Field({ label, labelHidden = false, multiline, style, ...props }) {
  const { color, mode, styles } = useUI();
  return <View style={styles.field}>
    {!labelHidden && <Text style={styles.fieldLabel}>{label}</Text>}<TextInput accessibilityLabel={label} placeholderTextColor={color.faint} selectionColor={color.accent}
      autoCapitalize="none" keyboardAppearance={mode} multiline={multiline} {...props} style={[styles.input, multiline && styles.multiline, style]} />
  </View>;
}

export function SearchField({ value, onChangeText, placeholder = 'Search', onSubmitEditing }) {
  const { color, mode, styles } = useUI();
  return <View style={styles.search}><Icon name="search" size={18} tint={color.faint} />
    <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={color.faint} value={value} onChangeText={onChangeText}
      onSubmitEditing={onSubmitEditing} returnKeyType="search" autoCapitalize="none" keyboardAppearance={mode} style={styles.searchInput} />
  </View>;
}

export function ThemeSwitch(props) {
  const { color } = useTheme();
  return <Switch trackColor={{ false: color.controlBorder, true: color.accent }} thumbColor={color.accentInk} {...props} />;
}

export function Notice({ children, error, icon = 'alert' }) {
  const { color, styles } = useUI();
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.notice, error && styles.noticeError]}>
    <Icon name={icon} size={18} tint={error ? color.danger : color.accent} /><Muted style={[styles.expand, error && { color: color.danger }]}>{children}</Muted>
  </View>;
}

export function Empty({ title, description, icon = 'tray', children }) {
  const { styles } = useUI();
  return <Card style={styles.empty}><View style={styles.emptyIcon}><Icon name={icon} size={29} /></View>
    <Text style={styles.sectionTitle}>{title}</Text>{description && <Muted style={{ textAlign: 'center' }}>{description}</Muted>}{children}
  </Card>;
}

export function RequestFailure({ result, busy = false, retry = 'Retry' }) {
  const { state, accountId } = useWorkspace();
  const navigation = React.useContext(NavigationContext);
  const offline = result.status === 0;
  const local = offline && !accountId && navigation && state;
  return <Card>
    <Icon name={offline ? 'offline' : 'server'} size={28} />
    <Title compact>{offline ? 'Connection unavailable' : result.status >= 500 ? 'Couldn’t load this right now' : 'Unable to load'}</Title>
    <Body accessibilityRole="alert" accessibilityLiveRegion="polite">{result.error}</Body>
    {offline && <Muted>{accountId ? 'Reconnect before saving changes to your account.' : 'Guest progress is stored on this device.'}</Muted>}
    <Button icon="repeat" busy={busy} onPress={result.refresh}>{retry}</Button>
    {local && <>
      <Label>Available offline</Label>
      <Row icon="review" title="Flashcards" trailing={String(state.cards.length)} onPress={() => navigation.navigate('Flashcards')} />
      <Row icon="pen" title="Knowledge Vault" trailing={String(state.notes.length)} onPress={() => navigation.navigate('Vault')} />
    </>}
  </Card>;
}

export function Remote({ result, children }) {
  const { color } = useUI();
  return <>
    {!!result.error && <RequestFailure result={result} />}
    {result.data ? children(result.data) : result.loading ? <ActivityIndicator accessibilityLabel="Loading" color={color.accent} style={{ marginVertical: 20 }} /> : null}
  </>;
}

export function Sheet({ title, onClose, children, dock, leading, subtitle }) {
  const { styles } = useUI();
  const { reduceMotion, systemReduced } = useTheme();
  return <Modal animationType={reduceMotion || systemReduced ? 'none' : 'slide'} transparent onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView style={styles.sheetShade} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.expand} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss sheet" />
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.handle} />
        <View style={[styles.sheetHead, { gap: 10 }, leading && { paddingTop: 8, paddingBottom: 14 }]}>
          {leading}
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
            {!!subtitle && <Muted numberOfLines={1}>{subtitle}</Muted>}
          </View>
          <IconButton name="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 14, gap: 11 }}>{children}</ScrollView>
        {dock && <View style={styles.dock}>{dock}</View>}
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Select({ label, value, items, onChange, format = String, inline = false }) {
  const { styles } = useUI();
  const [open, setOpen] = useState(false);
  const options = items.map(item => <Row key={String(item)} title={format(item)} selected={item === value}
    onPress={() => { onChange(item); setOpen(false); }} trailing={item === value ? <Icon name="check" /> : undefined} />);
  return <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <Row title={format(value)} trailing={<Icon name="down" />} onPress={() => setOpen(!open)} />
    {open && (inline ? <View style={{ gap: 4 }}>{options}</View> : <Sheet title={label} onClose={() => setOpen(false)}>{options}</Sheet>)}
  </View>;
}

export function Confirm({ title, message, children = title, onConfirm }) {
  const [open, setOpen] = useState(false);
  const action = useAction();
  return <>
    <Button variant="danger" onPress={() => { action.setError(''); setOpen(true); }}>{children}</Button>
    {open && <Sheet title={title} onClose={() => { if (!action.busy) setOpen(false); }} dock={<Button variant="danger" busy={action.busy} onPress={() => action.run(async () => { await onConfirm(); setOpen(false); })}>{title}</Button>}>
      <Body>{message}</Body>{action.error ? <Notice error>{action.error}</Notice> : null}
      <Button variant="quiet" disabled={action.busy} onPress={() => setOpen(false)}>Cancel</Button>
    </Sheet>}
  </>;
}

export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async task => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError('');
    try { return await task(); }
    catch (failure) { setError(failure?.message || 'Something went wrong. Try again.'); return undefined; }
    finally { running.current = false; setBusy(false); }
  };
  return { busy, error, run, setError };
}

const actionsStyle = { flexDirection: 'row', gap: 9, flexWrap: 'wrap' };

const createStyles = color => StyleSheet.create({
  expand: { flex: 1, minWidth: 0 }, page: { flex: 1, backgroundColor: color.bg },
  header: { minHeight: 55, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  navStart: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 3 },
  navTitle: { flexShrink: 1, color: color.secondary, fontSize: 15, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  brand: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  brandText: { color: color.text, fontSize: 25, letterSpacing: -0.7, fontWeight: '800' },
  iconButton: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, iconPressed: { backgroundColor: color.accentSoft },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 26, gap: 13, width: '100%', maxWidth: 760, alignSelf: 'center' },
  fixedContent: { flex: 1, minHeight: 0 },
  dock: { width: '100%', alignSelf: 'center', backgroundColor: color.bg, paddingHorizontal: 18, paddingVertical: 10, borderTopWidth: 1, borderColor: color.edge },
  titleBlock: { gap: 7, paddingTop: 4 }, title: { color: color.text, fontSize: 36, letterSpacing: -1.35, fontWeight: '800' }, compactTitle: { fontSize: 29, letterSpacing: -0.75 },
  label: { color: color.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.85, textTransform: 'uppercase' },
  subtitle: { fontSize: 15, lineHeight: 22 }, body: { color: color.text, fontSize: 15, lineHeight: 22 }, muted: { color: color.secondary, fontSize: 13, lineHeight: 19 },
  button: { minHeight: 50, paddingVertical: 11, paddingHorizontal: 15, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, overflow: 'hidden' },
  buttonSecondary: { borderWidth: 1, borderColor: color.controlBorder, backgroundColor: color.raised }, quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  danger: { backgroundColor: color.dangerSurface, borderColor: color.dangerBorder }, buttonText: { fontWeight: '800', fontSize: 15, flexShrink: 1, textAlign: 'center' },
  hero: { borderRadius: 24, borderWidth: 1, borderColor: color.heroBorder, padding: 16, overflow: 'hidden', position: 'relative' },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 7 }, heroCopy: { flex: 1, minWidth: 0, gap: 5 },
  heroArt: { opacity: 0.88 }, heroActions: { gap: 10, marginTop: 14 },
  heroTitle: { color: color.text, fontSize: 25, lineHeight: 29, letterSpacing: -0.45, fontWeight: '800' },
  orbit: { position: 'relative', justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', borderRadius: 180, borderWidth: 1, borderColor: color.ring, transform: [{ rotate: '-23deg' }] },
  orbitBadge: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.orbitBorder, transform: [{ rotate: '-10deg' }], shadowColor: color.orbitGlow, shadowOpacity: 0.27, shadowRadius: 14, elevation: 4 },
  spark: { position: 'absolute', width: 6, height: 6, borderRadius: 12, backgroundColor: color.spark },
  card: { backgroundColor: color.panel, borderColor: color.edge, borderWidth: 1, borderRadius: 17, padding: 14, gap: 9 }, emphasized: { backgroundColor: color.raised, borderColor: color.featuredBorder },
  section: { gap: 9, marginTop: 5 }, sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { color: color.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.28, flexShrink: 1 },
  pill: { backgroundColor: color.accentSoft, minHeight: 25, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 14, justifyContent: 'center', alignSelf: 'flex-start' },
  pillText: { color: color.accentText, fontWeight: '700', fontSize: 11, maxWidth: 125 },
  avatar: { width: 40, height: 40, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.avatarBorder },
  avatarLarge: { width: 66, height: 66, borderRadius: 35 }, avatarText: { color: color.avatarInk, fontWeight: '800', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: color.panel, borderWidth: 1, borderColor: color.edge },
  rowActive: { borderColor: color.selectedBorder, backgroundColor: color.raised }, rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: color.text, fontWeight: '700', fontSize: 15, lineHeight: 20 }, rowDescription: { fontSize: 12, lineHeight: 17 },
  tile: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accentSoft },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderWidth: 1, borderColor: color.edge, borderRadius: 15, backgroundColor: color.panel },
  segment: { flexGrow: 1, flexBasis: '25%', minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderRadius: 11 },
  segmentSelected: { backgroundColor: color.accent }, segmentText: { color: color.secondary, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  progress: { height: 7, borderRadius: 8, backgroundColor: color.track, overflow: 'hidden' }, progressFill: { height: '100%', borderRadius: 8 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, metric: { flex: 1, minWidth: 86, borderRadius: 14, backgroundColor: color.panel, borderWidth: 1, borderColor: color.edge, padding: 10, gap: 4 },
  number: { color: color.text, fontSize: 20, fontWeight: '800' }, field: { gap: 6 }, fieldLabel: { color: color.text, fontSize: 13, fontWeight: '700' },
  input: { color: color.text, fontSize: 16, minHeight: 48, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: color.panel, borderColor: color.edge, borderWidth: 1 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  search: { backgroundColor: color.panel, borderColor: color.edge, borderWidth: 1, borderRadius: 13, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, gap: 8 },
  searchInput: { flex: 1, minHeight: 47, color: color.text, fontSize: 16 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderColor: color.featuredBorder, backgroundColor: color.raised, padding: 11, borderRadius: 12 },
  noticeError: { backgroundColor: color.dangerSurface, borderColor: color.dangerBorder }, empty: { alignItems: 'center', padding: 17 }, emptyIcon: { width: 54, height: 54, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accentSoft },
  sheetShade: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: color.bg, maxHeight: '88%', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: color.edge, overflow: 'hidden' },
  handle: { width: 38, height: 4, borderRadius: 4, backgroundColor: color.faint, alignSelf: 'center', marginTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 18, paddingRight: 9 },
});

const themedStyles = { dark: createStyles(palettes.dark), light: createStyles(palettes.light) };

const stitchStyles = Object.fromEntries(Object.entries(stitchPalettes).map(([mode, color]) => {
  const base = createStyles(color);
  const styles = Object.fromEntries(Object.entries(base).map(([key, value]) => [key, { ...StyleSheet.flatten(value), ...(StyleSheet.flatten(value).fontSize && { fontFamily: 'Geist', fontWeight: '400' }) }]));
  const set = (key, value) => { styles[key] = { ...styles[key], ...value }; };
  set('header', { minHeight: 64, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: color.edge });
  set('navTitle', { fontFamily: 'SpaceGrotesk', fontSize: 22, lineHeight: 28, color: color.text });
  set('content', { padding: 16, paddingTop: 16, gap: 20 });
  set('title', { fontFamily: 'SpaceGroteskBold', fontSize: 24, lineHeight: 30, letterSpacing: -.2 });
  set('compactTitle', { fontFamily: 'SpaceGrotesk', fontSize: 22, lineHeight: 28, letterSpacing: -.15 });
  set('subtitle', { fontSize: 12, lineHeight: 17 });
  set('body', { fontSize: 14, lineHeight: 20 });
  set('muted', { fontSize: 12, lineHeight: 17 });
  set('label', { fontFamily: 'GeistMedium', fontSize: 11, letterSpacing: .2 });
  set('button', { minHeight: 40, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 14 });
  set('buttonText', { fontFamily: 'GeistSemiBold', fontSize: 12, fontWeight: '400' });
  set('buttonSecondary', { backgroundColor: mode === 'dark' ? '#2C2832' : '#EDE5F3', borderColor: color.edge });
  set('sectionTitle', { fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24, letterSpacing: 0 });
  set('section', { gap: 12, marginTop: 0 });
  set('card', { padding: 16, gap: 12, borderRadius: 12 });
  set('row', { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, minHeight: 58 });
  set('rowTitle', { fontFamily: 'GeistSemiBold', fontSize: 13, lineHeight: 18 });
  set('tile', { width: 36, height: 36, borderRadius: 8 });
  set('pill', { paddingVertical: 2, paddingHorizontal: 8, minHeight: 18, borderRadius: 20 });
  set('pillText', { fontFamily: 'GeistMedium', fontSize: 10, maxWidth: 170 });
  set('input', { fontFamily: 'Geist', fontSize: 14, minHeight: 44, borderRadius: 8, paddingVertical: 10 });
  set('search', { borderRadius: 8 });
  set('searchInput', { fontFamily: 'Geist', fontSize: 14, minHeight: 42 });
  set('fieldLabel', { fontFamily: 'GeistMedium', fontSize: 12 });
  set('number', { fontFamily: 'SpaceGroteskBold', fontSize: 28 });
  set('metric', { borderRadius: 12, padding: 16 });
  set('notice', { borderRadius: 10, backgroundColor: color.raised });
  set('iconButton', { width: 40, height: 40, borderRadius: 20 });
  set('sheet', { borderTopLeftRadius: 16, borderTopRightRadius: 16 });
  return [mode, styles];
}));
