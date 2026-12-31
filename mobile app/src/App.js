import { BriefingScreen } from './Briefing';
import React, { useCallback, useEffect, useRef } from 'react';
import { Modal, Pressable, Text, StyleSheet, View, useWindowDimensions } from 'react-native';
import { getFocusedRouteNameFromRoute, DarkTheme, DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AboutScreen, AccountDataScreen, AppearanceScreen, ConnectionsScreen, EditProfileScreen, GoalScreen, GuestTransferScreen, LinkFailureScreen, PreferencesScreen, ProfileScreen, RecoveryScreen, RegisterScreen, ResetPasswordScreen, SettingsScreen, SignInScreen, VerifyScreen, WelcomeScreen } from './account';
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
import { IntelligenceScreen, OrbitCommandScreen, OrbitSettings } from './OrbitIntelligence';
import { MoreSheet, WorkspaceHub } from './WorkspaceHub';
import { PlanDetailsScreen, PlanEditorScreen, PlanImportScreen, PlanReaderScreen, PlansScreen, PublishScreen } from './learning';
import { SearchScreen } from './WorkspaceSearch';
import { TodayScreen } from './today';
import { DailyFocusScreen, FocusTaskScreen } from './daily-focus';
import { AttemptHistoryScreen, PracticeTrackerScreen, PracticeScreen, PracticeSyncScreen, ProblemScreen, RoadmapsScreen, SolutionEditScreen, SolutionsScreen } from './practice';
import { ArticleScreen, EventsScreen, FeedScreen, ReadingShelfScreen, ReelsScreen } from './reading';
import { ReviewScreen, DailyRead, RevisionActivity, MixedQueue } from './revision';
import { FlashcardLibraryScreen, FlashcardScreen, ReviewHistoryScreen } from './flashcards';
import { ReviewSessionScreen } from './review-session';
import { ProjectScreen, ProjectEditor } from './ProjectsDesign';
import { listenForRevisionPush, refreshRevisionPush } from './revision-push';
import { ExpiredSession, FeedbackBar } from './SystemStates';
import { useWorkspace, WorkspaceProvider } from './state';
import { DesignPage, RequestFailure, Button, Icon, WorkspaceBarVisible, Notice, useAction } from './ui';
import { ThemeProvider, useTheme, stitchPalettes } from './theme';
import { hideNativeSplash, StartupSplash } from './startup';
import { PlanAvailabilityScreen, PlanEditDayScreen } from './planning';

const Root = createNativeStackNavigator();
const Flow = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const stackOptions = (color, reduced) => ({ animation: reduced ? 'none' : 'default', headerShown: false, contentStyle: { backgroundColor: color.bg } });
const access = {
  SignIn: SignInScreen, Register: RegisterScreen, Verify: VerifyScreen, Recovery: RecoveryScreen, ResetPassword: ResetPasswordScreen, GuestTransfer: GuestTransferScreen,
};
const work = {
  Intelligence: IntelligenceScreen, OrbitCommand: OrbitCommandScreen, DecisionLab: OrbitCommandScreen,
  ReviewHome: ReviewScreen, ProfileHome: ProfileScreen,
  PathSyllabus, PathSchedule, RoadmapTopic,
  DailyFocus: DailyFocusScreen, FocusTask: FocusTaskScreen,
  PlanAvailability: PlanAvailabilityScreen, PlanEditDay: PlanEditDayScreen, PlanSession: PlanDetailsScreen,
  Plans: PlansScreen, PlanDetails: PlanDetailsScreen, PlanEditor: PlanEditorScreen, PlanImport: PlanImportScreen, PlanReader: PlanReaderScreen, Publish: PublishScreen,
  Briefing: BriefingScreen, Feed: FeedScreen, Reels: ReelsScreen, Article: ArticleScreen, ReadingShelf: ReadingShelfScreen, Events: EventsScreen, Roadmaps: RoadmapsScreen, Library: LibraryScreen, Resource: LibraryAdd, LibraryNotes: LibraryNotesScreen, GitHub: GitHubScreen, Repository: RepositoryScreen,
  PracticeTracker: PracticeTrackerScreen, Problem: ProblemScreen, AttemptHistory: AttemptHistoryScreen, Solutions: SolutionsScreen, SolutionEdit: SolutionEditScreen, PracticeSync: PracticeSyncScreen,
  DailyRead, RevisionActivity, MixedQueue,
  SmartRevisionSession: ReviewSessionScreen, ReviewSession: ReviewSessionScreen, ReviewHistory: ReviewHistoryScreen, Flashcards: FlashcardLibraryScreen, Vault: VaultScreen, Note: NoteScreen, NoteDetails: NoteDetailsScreen, Flashcard: FlashcardScreen, Mentor: MentorScreen, MentorAnswer: MentorAnswerScreen,
  Projects: ProjectsScreen, Project: ProjectScreen, ProjectEdit: ProjectEditor, Analytics: AnalyticsScreen, AnalyticsDetails: AnalyticsDetailsScreen, Search: SearchScreen, Notifications: NotificationsScreen,
  Community: CommunityScreen, PublicProfile: PublicProfileScreen, Arena: ArenaScreen, Battle: BattleScreen, BattleInvite: InviteScreen, MatchHistory: HistoryScreen, AnswerReview: AnswerReviewScreen, Leaderboard: LeaderboardScreen, Report: ReportScreen,
  Settings: SettingsScreen, Appearance: AppearanceScreen, Preferences: PreferencesScreen, EditProfile: EditProfileScreen, Connections: ConnectionsScreen, AccountData: AccountDataScreen, About: AboutScreen,
  ...access,
};
const registered = Object.entries(work);
const fullScreen = new Set(['Article', 'FocusTask', 'ReviewSession', 'SmartRevisionSession']);
const layout = ({ route, children }) => <WorkspaceBarVisible.Provider value={!fullScreen.has(route.name)}>
  {children}
</WorkspaceBarVisible.Provider>;

const tabScreens = [
  ['Today', 'Today', 'TodayHome', TodayScreen, 'home'],
  ['PlansTab', 'Plans', 'Plans', PlansScreen, 'plan'],
  ['Practice', 'Practice', 'PracticeHome', PracticeScreen, 'code'],
  ['ReelsTab', 'Reels', 'Reels', ReelsScreen, 'watch'],
  ['More', 'More', 'WorkspaceHub', WorkspaceHub, 'dots'],
].map(([name, label, home, component, icon]) => ({ name, label, home, icon, component: function WorkspaceFlow() {
  const { mode, reduceMotion, systemReduced } = useTheme();
  return <Flow.Navigator initialRouteName={home} screenLayout={layout} screenOptions={stackOptions(stitchPalettes[mode], reduceMotion || systemReduced)}>
    <Flow.Screen name={home} component={component} />
    {registered.map(([route, Screen]) => route !== home && <Flow.Screen key={route} name={route} component={Screen} />)}
  </Flow.Navigator>;
} }));

function WorkspaceBar({ state, navigation }) {
  const { mode } = useTheme();
  const [more, setMore] = React.useState(false);
  const focused = getFocusedRouteNameFromRoute(state.routes[state.index]);
  const bar = stitchPalettes[mode];
  if (fullScreen.has(focused)) return null;
  const open = screen => {
    setMore(false);
    navigation.navigate('More', { screen, initial: false, pop: true });
  };
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={{ backgroundColor: bar.tab }}>
    <View accessibilityRole="tablist" accessibilityLabel="Main navigation" style={{ minHeight: 60, flexDirection: 'row', borderTopWidth: 1, borderColor: bar.edge }}>
      {state.routes.map((route, index) => {
        const { label, icon } = tabScreens[index];
        const selected = more ? route.name === 'More' : state.index === index;
        const tint = selected ? bar.accent : bar.secondary;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} aria-selected={selected}
          accessibilityState={{ selected, ...(route.name === 'More' ? { expanded: more } : {}) }}
          style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 7, opacity: pressed ? 0.7 : 1 })}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          onPress={() => {
            if (route.name === 'More') return setMore(true);
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!event.defaultPrevented && state.index !== index) navigation.navigate(route.name);
          }}>
          <Icon name={icon} size={21} tint={tint} />
          <Text style={{ fontSize: 11, lineHeight: 15, color: tint, fontFamily: 'GeistMedium' }}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {more && <MoreSheet close={() => setMore(false)} open={open} />}
  </SafeAreaView>;
}

function WorkspaceTabs() {
  return <OrbitSettings><Tabs.Navigator tabBar={props => <WorkspaceBar {...props} />} initialRouteName="Today" backBehavior="history"
    screenOptions={{ headerShown: false }}>
    {tabScreens.map(item => <Tabs.Screen key={item.name} name={item.name} component={item.component} options={{ title: item.label }} />)}
  </Tabs.Navigator></OrbitSettings>;
}

function AccountGate() {
  const { color, mode, reduceMotion, systemReduced } = useTheme();
  const { ready, bootError, bootstrap, accountId, user, recovery, accountStatus, accountError, refreshAccount, signOutLocal, auth } = useWorkspace();
  const action = useAction();
  const blocked = !ready || (!recovery && accountId && !user);
  const error = bootError || accountError;
  const failed = blocked && error;
  return <>
    <StartupSplash mode={mode} reduced={reduceMotion || systemReduced} failed={Boolean(failed)} visible={Boolean(blocked && !error)} />
    {failed ? <View style={[local.gate, { backgroundColor: color.bg }]}><DesignPage title="DevOrbit">
      <RequestFailure result={{ error, status: accountStatus, refresh: () => action.run(ready ? refreshAccount : bootstrap) }}
        busy={action.busy} retry="Try again" />
      {ready && !user && auth && <Button variant="secondary" icon="logOut" busy={action.busy}
        onPress={() => action.run(signOutLocal)}>Sign out and use guest workspace</Button>}
      {!!action.error && <Notice error>{action.error}</Notice>}
    </DesignPage></View> : null}
  </>;
}

export function Application() {
  const { color, mode, reduceMotion, systemReduced } = useTheme();
  const base = mode === 'light' ? DefaultTheme : DarkTheme;
  const theme = { ...base, colors: { ...base.colors, primary: color.accent, background: color.bg, card: color.panel, text: color.text, border: color.edge, notification: color.accent } };
  const { ready, intro, accountId, expired, restart, recovery, linkFailure, setLinkFailure, user, api, config, refreshAccount, act } = useWorkspace();
  const ref = useNavigationContainerRef();
  const owner = user?.id;
  const activeOwner = useRef(owner);
  activeOwner.current = owner;
  const revisionLink = useRef(null);
  const openRevision = useCallback(() => {
    const link = revisionLink.current;
    if (!link || !ref.isReady() || !owner || recovery || expired) return;
    revisionLink.current = null;
    if (link.owner !== owner) return;
    const screen = link.kind === 'learning-plan' ? 'PlanSession' : link.destination === 'session' ? 'SmartRevisionSession' : link.destination === 'flashcards' ? 'ReviewSession' : 'ReviewHome';
    void refreshAccount().catch(() => null).then(() => {
      if (activeOwner.current !== owner || !ref.isReady()) return;
      if (link.kind === 'daily-briefing') {
        ref.navigate('Workspace', { screen: 'Today', params: { screen: 'Briefing', initial: false } });
        return;
      }
      ref.navigate('Workspace', { screen: link.kind === 'learning-plan' ? 'PlansTab' : 'More', params: { screen, params: link.kind === 'learning-plan' ? { enrollmentId: link.enrollmentId } : undefined, initial: false } });
      if (link.kind === 'learning-plan' && ['snoozePlan', 'skipPlan'].includes(link.action)) {
        void act({ type: 'plan-reminder', windowKey: link.windowKey, action: link.action === 'snoozePlan' ? 'snooze' : 'skip' }).catch(error => {
          if (activeOwner.current === owner && ref.isReady()) ref.navigate('Workspace', { screen: 'PlansTab', params: { screen: 'PlanSession', params: { enrollmentId: link.enrollmentId, notice: 'Reminder preference was not saved: ' + error.message }, initial: false } });
        });
      }
    });
  }, [owner, recovery, expired, ref, refreshAccount, act]);
  useEffect(() => listenForRevisionPush(link => { revisionLink.current = link; openRevision(); }), [openRevision]);
  useEffect(() => { openRevision(); }, [openRevision]);
  useEffect(() => owner && config.revisionPush ? refreshRevisionPush(api, owner) : undefined, [api, config.revisionPush, owner]);
  useEffect(() => {
    if (!linkFailure || !ref.isReady()) return;
    if (!recovery) ref.navigate('LinkFailure', linkFailure);
    setLinkFailure(null);
  }, [linkFailure, recovery, ref, setLinkFailure]);
  const openRecovery = () => {
    if (ref.isReady() && ref.getCurrentRoute()?.name !== 'ResetPassword') ref.navigate('ResetPassword');
  };
  useEffect(() => { if (recovery) openRecovery(); }, [recovery]);
  return <View testID="app-root" onLayout={hideNativeSplash} style={[local.root, { backgroundColor: color.bg }]}>
    <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
    {ready && (!expired || !!accountId || recovery) && <NavigationContainer key={restart} theme={theme} ref={ref} onReady={() => { if (recovery) openRecovery(); else openRevision(); }}>
      <Root.Navigator id="AppStack" initialRouteName={restart ? 'SignIn' : intro || accountId ? 'Workspace' : 'Welcome'} screenOptions={stackOptions(color, reduceMotion || systemReduced)}>
        <Root.Screen name="Workspace" component={WorkspaceTabs} />
        <Root.Screen name="Welcome" component={WelcomeScreen} />
        <Root.Screen name="LinkFailure" component={LinkFailureScreen} />
        <Root.Screen name="Goal" component={GoalScreen} />
        <Root.Screen name="Appearance" component={AppearanceScreen} />
        {Object.entries(access).map(([route, Screen]) => <Root.Screen key={route} name={route} component={Screen} initialParams={restart && route === 'SignIn' ? { initial: true } : undefined} />)}
      </Root.Navigator>
    </NavigationContainer>}
    <FeedbackBar />
    <AccountGate />
    {expired && !recovery && <Modal visible onRequestClose={() => {}}><ExpiredSession /></Modal>}
  </View>;
}

export default function App() {
  const { height } = useWindowDimensions();
  return <View style={{ flex: 1, minHeight: height, backgroundColor: '#100E17' }}><SafeAreaProvider style={{ flex: 1 }}><ThemeProvider><WorkspaceProvider><Application /></WorkspaceProvider></ThemeProvider></SafeAreaProvider></View>;
}

const local = StyleSheet.create({
  root: { flex: 1 },
  gate: { ...StyleSheet.absoluteFillObject, zIndex: 20 },
});
