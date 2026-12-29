import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, Text, StyleSheet, View, useWindowDimensions } from 'react-native';
import { getFocusedRouteNameFromRoute, DarkTheme, DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AboutScreen, AccountDataScreen, AppearanceScreen, ConnectionsScreen, EditProfileScreen, GoalScreen, GuestTransferScreen, PreferencesScreen, ProfileScreen, RecoveryScreen, RegisterScreen, ResetPasswordScreen, SettingsScreen, SignInScreen, VerifyScreen, WelcomeScreen } from './account';
import { ArenaScreen, BattleScreen, InviteScreen, HistoryScreen, AnswerReviewScreen } from './ArenaDesign';
import { NotificationsScreen } from './community';
import { CommunityScreen, LeaderboardScreen, PublicProfileScreen, ReportScreen } from './CommunityDesign';
import { PathSyllabus, RoadmapTopic } from './RoadmapDesign';
import PathSchedule from './path-schedule';
import { VaultScreen, NoteScreen, NoteDetailsScreen } from './vault';
import { LibraryScreen, LibraryNotesScreen } from './LibraryDesign';
import LibraryAdd from './LibraryAdd';
import { GitHubScreen, RepositoryScreen } from './GitHubDesign';
import { AnalyticsScreen, AnalyticsDetailsScreen } from './AnalyticsDesign';
import { MentorAnswerScreen, MentorScreen, ProjectsScreen } from './knowledge';
import { LearnScreen, PlanDetailsScreen, PlanEditorScreen, PlanImportScreen, PlanReaderScreen, PlansScreen, PublishScreen, SearchScreen } from './learning';
import { TodayScreen } from './today';
import { DailyFocusScreen, FocusTaskScreen } from './daily-focus';
import { AttemptHistoryScreen, PracticeTrackerScreen, PracticeScreen, PracticeSyncScreen, ProblemScreen, RoadmapsScreen, SolutionEditScreen, SolutionsScreen } from './practice';
import { ArticleScreen, EventsScreen, FeedScreen, ReadingShelfScreen, ReelsScreen } from './reading';
import { ReviewScreen, DailyRead, RevisionActivity, MixedQueue } from './revision';
import { FlashcardLibraryScreen, FlashcardScreen, ReviewHistoryScreen } from './flashcards';
import { ReviewSessionScreen } from './review-session';
import { ProjectScreen, ProjectEditor } from './ProjectsDesign';
import { listenForRevisionPush, refreshRevisionPush } from './revision-push';
import { auth } from './api';
import { useWorkspace, WorkspaceProvider } from './state';
import { Brand, Button, Icon, Sheet, Row, Muted, Notice, Page, useAction } from './ui';
import { ThemeProvider, useTheme, stitchPalettes, StitchTheme } from './theme';
import { hideNativeSplash, StartupSplash } from './startup';
import { PlanAvailabilityScreen, PlanEditDayScreen } from './planning';

const Root = createNativeStackNavigator();
const Flow = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const stackOptions = color => ({ headerShown: false, contentStyle: { backgroundColor: color.bg } });
const access = {
  SignIn: SignInScreen, Register: RegisterScreen, Verify: VerifyScreen, Recovery: RecoveryScreen, ResetPassword: ResetPasswordScreen, GuestTransfer: GuestTransferScreen,
};
const work = {
  PathSyllabus, PathSchedule, RoadmapTopic,
  DailyFocus: DailyFocusScreen, FocusTask: FocusTaskScreen,
  PlanAvailability: PlanAvailabilityScreen, PlanEditDay: PlanEditDayScreen, PlanSession: PlanDetailsScreen,
  Plans: PlansScreen, PlanDetails: PlanDetailsScreen, PlanEditor: PlanEditorScreen, PlanImport: PlanImportScreen, PlanReader: PlanReaderScreen, Publish: PublishScreen,
  Feed: FeedScreen, Reels: ReelsScreen, Article: ArticleScreen, ReadingShelf: ReadingShelfScreen, Events: EventsScreen, Roadmaps: RoadmapsScreen, Library: LibraryScreen, Resource: LibraryAdd, LibraryNotes: LibraryNotesScreen, GitHub: GitHubScreen, Repository: RepositoryScreen,
  PracticeTracker: PracticeTrackerScreen, Problem: ProblemScreen, AttemptHistory: AttemptHistoryScreen, Solutions: SolutionsScreen, SolutionEdit: SolutionEditScreen, PracticeSync: PracticeSyncScreen,
  DailyRead, RevisionActivity, MixedQueue,
  SmartRevisionSession: ReviewSessionScreen, ReviewSession: ReviewSessionScreen, ReviewHistory: ReviewHistoryScreen, Flashcards: FlashcardLibraryScreen, Vault: VaultScreen, Note: NoteScreen, NoteDetails: NoteDetailsScreen, Flashcard: FlashcardScreen, Mentor: MentorScreen, MentorAnswer: MentorAnswerScreen,
  Projects: ProjectsScreen, Project: ProjectScreen, ProjectEdit: ProjectEditor, Analytics: AnalyticsScreen, AnalyticsDetails: AnalyticsDetailsScreen, Search: SearchScreen, Notifications: NotificationsScreen,
  Community: CommunityScreen, PublicProfile: PublicProfileScreen, Arena: ArenaScreen, Battle: BattleScreen, BattleInvite: InviteScreen, MatchHistory: HistoryScreen, AnswerReview: AnswerReviewScreen, Leaderboard: LeaderboardScreen, Report: ReportScreen,
  Settings: SettingsScreen, Appearance: AppearanceScreen, Preferences: PreferencesScreen, EditProfile: EditProfileScreen, Connections: ConnectionsScreen, AccountData: AccountDataScreen, About: AboutScreen,
  ...access,
};
const registered = Object.entries(work);
const tabScreens = [
  ['Today', TodayScreen, 'home'], ['Learn', LearnScreen, 'learn'], ['Practice', PracticeScreen, 'practice'],
  ['Review', ReviewScreen, 'review'], ['Profile', ProfileScreen, 'profile'],
].map(([name, component, icon]) => ({ name, icon, component: function WorkspaceFlow() {
  const { color } = useTheme();
  return <Flow.Navigator initialRouteName={`${name}Home`} screenOptions={stackOptions(color)}>
    <Flow.Screen name={`${name}Home`} component={component} />
    {registered.map(([route, Screen]) => <Flow.Screen key={route} name={route} component={Screen} />)}
  </Flow.Navigator>;
} }));

function WorkspaceBar(props) {
  const { state, navigation } = props;
  const parent = state.routes[state.index];
  const { mode } = useTheme();
  const [more, setMore] = React.useState(false);
  const reels = getFocusedRouteNameFromRoute(parent) === 'Reels';
  const bar = stitchPalettes[mode];
  if (['Article', 'FocusTask', 'ReviewSession', 'SmartRevisionSession'].includes(getFocusedRouteNameFromRoute(parent))) return null;
  if (!['Feed', 'Reels', 'Roadmaps'].includes(getFocusedRouteNameFromRoute(parent))) return <BottomTabBar {...props} />;
  const links = [
    ['Today', 'home', 'Today', 'TodayHome'], ['Plans', 'plan', 'Learn', 'Plans'],
    ['Practice', 'practice', 'Practice', 'PracticeHome'], reels ? ['Reels', 'watch', parent.name, 'Reels'] :
      getFocusedRouteNameFromRoute(parent) === 'Roadmaps' ? ['Roadmaps', 'map', parent.name, 'Roadmaps'] : ['Vault', 'archive', parent.name, 'Vault'],
    reels ? ['More', 'dots', parent.name, 'More'] : ['Feed', 'feed', parent.name, 'Feed'],
  ];
  return <SafeAreaView edges={['bottom']} style={{ backgroundColor: bar.tab }}>
    <View style={{ height: 65, flexDirection: 'row', borderTopWidth: 1, borderColor: bar.edge }}>
      {links.map(([label, icon, tab, screen]) => {
        const selected = reels ? screen === 'Reels' : getFocusedRouteNameFromRoute(parent) === 'Roadmaps' ? screen === 'Roadmaps' : screen === 'Feed';
        const tint = selected ? bar.accent : bar.secondary;
        return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected }}
          style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 3 }}
          onPress={() => { if (screen === 'More') setMore(true); else if (!selected) navigation.navigate(tab, { screen }); }}>
          <Icon name={icon} size={19} tint={tint} />
          <Text style={{ fontSize: 11, lineHeight: 14, color: tint, fontFamily: 'GeistMedium' }}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {more && reels && <StitchTheme><Sheet title="More" onClose={() => setMore(false)}>
      {[['Tech Feed', 'feed', 'Feed'], ['Reading shelf', 'save', 'ReadingShelf'],
        ['Knowledge Vault', 'archive', 'Vault'], ['Learning Library', 'library', 'Library']].map(([title, icon, screen]) =>
        <Row key={screen} title={title} icon={icon} onPress={() => {
          setMore(false);
          navigation.navigate(parent.name, { screen });
        }} />)}
    </Sheet></StitchTheme>}
  </SafeAreaView>;
}

function WorkspaceTabs() {
  const { color } = useTheme();
  return <Tabs.Navigator tabBar={props => <WorkspaceBar {...props} />} initialRouteName="Today" screenOptions={{
    headerShown: false, tabBarStyle: { backgroundColor: color.tab, borderTopColor: color.edge, minHeight: 57 },
    tabBarActiveTintColor: color.accentText, tabBarInactiveTintColor: color.faint,
    tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
  }}>
    {tabScreens.map(item => <Tabs.Screen key={item.name} name={item.name} component={item.component} options={{
      tabBarAccessibilityLabel: item.name,
      tabBarIcon: ({ focused, color: tint }) => <View style={[local.tabIcon, focused && { backgroundColor: color.accentSoft }]}><Icon name={item.icon} size={20} tint={tint} /></View>,
    }} />)}
  </Tabs.Navigator>;
}

function AccountGate() {
  const { color } = useTheme();
  const { ready, bootError, bootstrap, accountId, user, recovery, accountError, refreshAccount, loadAccount } = useWorkspace();
  const action = useAction();
  const blocked = !ready || (!recovery && accountId && !user);
  const error = bootError || accountError;
  if (!blocked || !error) return <StartupSplash visible={Boolean(blocked)} />;
  return <View style={[local.gate, { backgroundColor: color.bg }]}><Page title="DevOrbit">
    <Brand />
    {error ? <>
      <Notice error>{error}</Notice>
      <Button icon="repeat" busy={action.busy} onPress={() => action.run(ready ? refreshAccount : bootstrap)}>Try again</Button>
      {ready && !user && auth && <Button variant="secondary" icon="logOut" busy={action.busy} onPress={() => action.run(async () => {
        const result = await auth.signOut({ scope: 'local' });
        if (result.error) throw result.error;
        await loadAccount(null);
      })}>Sign out and use guest workspace</Button>}
      {action.error && <Notice error>{action.error}</Notice>}
    </> : <><ActivityIndicator accessibilityLabel="Loading workspace" color={color.accent} /><Muted>Opening your workspace…</Muted></>}
  </Page></View>;
}

function Application() {
  const { color, mode } = useTheme();
  const base = mode === 'light' ? DefaultTheme : DarkTheme;
  const theme = { ...base, colors: { ...base.colors, primary: color.accent, background: color.bg, card: color.panel, text: color.text, border: color.edge, notification: color.accent } };
  const { ready, intro, accountId, recovery, user, api, config, refreshAccount, act } = useWorkspace();
  const ref = useNavigationContainerRef();
  const owner = user?.id;
  const activeOwner = useRef(owner);
  activeOwner.current = owner;
  const revisionLink = useRef(null);
  const openRevision = useCallback(() => {
    const link = revisionLink.current;
    if (!link || !ref.isReady() || !owner || recovery) return;
    revisionLink.current = null;
    if (link.owner !== owner) return;
    const screen = link.kind === 'learning-plan' ? 'PlanSession' : link.destination === 'session' ? 'SmartRevisionSession' : link.destination === 'flashcards' ? 'ReviewSession' : 'ReviewHome';
    void refreshAccount().catch(() => null).then(() => {
      if (activeOwner.current !== owner || !ref.isReady()) return;
      ref.navigate('Workspace', { screen: link.kind === 'learning-plan' ? 'Learn' : 'Review', params: { screen, params: link.kind === 'learning-plan' ? { enrollmentId: link.enrollmentId } : undefined, initial: false } });
      if (link.kind === 'learning-plan' && ['snoozePlan', 'skipPlan'].includes(link.action)) {
        void act({ type: 'plan-reminder', windowKey: link.windowKey, action: link.action === 'snoozePlan' ? 'snooze' : 'skip' }).catch(error => {
          if (activeOwner.current === owner && ref.isReady()) ref.navigate('Workspace', { screen: 'Learn', params: { screen: 'PlanSession', params: { enrollmentId: link.enrollmentId, notice: 'Reminder preference was not saved: ' + error.message }, initial: false } });
        });
      }
    });
  }, [owner, recovery, ref, refreshAccount, act]);
  useEffect(() => listenForRevisionPush(link => { revisionLink.current = link; openRevision(); }), [openRevision]);
  useEffect(() => { openRevision(); }, [openRevision]);
  useEffect(() => owner && config.revisionPush ? refreshRevisionPush(api, owner) : undefined, [api, config.revisionPush, owner]);
  const openRecovery = () => {
    if (ref.isReady() && ref.getCurrentRoute()?.name !== 'ResetPassword') ref.navigate('ResetPassword');
  };
  useEffect(() => { if (recovery) openRecovery(); }, [recovery]);
  return <View testID="app-root" onLayout={hideNativeSplash} style={[local.root, { backgroundColor: color.bg }]}>
    <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
    {ready && <NavigationContainer theme={theme} ref={ref} onReady={() => { if (recovery) openRecovery(); else openRevision(); }}>
      <Root.Navigator id="AppStack" initialRouteName={intro || accountId ? 'Workspace' : 'Welcome'} screenOptions={stackOptions(color)}>
        <Root.Screen name="Workspace" component={WorkspaceTabs} />
        <Root.Screen name="Welcome" component={WelcomeScreen} />
        <Root.Screen name="Goal" component={GoalScreen} />
        <Root.Screen name="Appearance" component={AppearanceScreen} />
        {Object.entries(access).map(([route, Screen]) => <Root.Screen key={route} name={route} component={Screen} />)}
      </Root.Navigator>
    </NavigationContainer>}
    <AccountGate />
  </View>;
}

export default function App() {
  const { height } = useWindowDimensions();
  return <View style={{ flex: 1, minHeight: height, backgroundColor: '#110C1E' }}><SafeAreaProvider style={{ flex: 1 }}><ThemeProvider><WorkspaceProvider><Application /></WorkspaceProvider></ThemeProvider></SafeAreaProvider></View>;
}

const local = StyleSheet.create({
  root: { flex: 1 },
  gate: { ...StyleSheet.absoluteFillObject, zIndex: 20 },
  tabIcon: { width: 39, height: 28, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
