import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { RouteErrorBoundary } from "./components/layout/RouteErrorBoundary";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { usePwaLifecycle } from "./hooks/usePwaLifecycle";
import { AppLayout } from "./components/layout/AppLayout";



import { PROTECTED_ROUTES, type ProtectedPageId } from './lib/protectedRoutes';
import { loadChatPage, loadFriendCalendarPage } from "./components/layout/routeModuleLoaders";
import {
  HomeRoutePage,
  AccountRoutePage,
  SettingsRoutePage,
  ReleaseHistoryRoutePage,
  PreferencesRoutePage,
  NotificationSettingsRoutePage,
  ProfileRoutePage,
  ExploreRoutePage,
  MessagesRoutePage,
  NotificationsRoutePage,
} from "./components/layout/routePageComponents";

// The update/install prompt does not need an initial network module fetch.
const PwaPrompt = lazy(() => import('./components/ui/PwaPrompt').then((m) => ({ default: m.PwaPrompt })));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then(({ VerifyEmailPage }) => ({ default: VerifyEmailPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then(({ ResetPasswordPage }) => ({ default: ResetPasswordPage })));


function PwaPromptGate() {
  const { installAvailable, updateAvailable } = usePwaLifecycle();
  if (!installAvailable && !updateAvailable) return null;
  return <Suspense fallback={null}><PwaPrompt /></Suspense>;
}

// Authentication UI is not part of signed-in Home's startup dependency graph.
const AuthPage = lazy(() => import("./pages/AuthPage")
  .then((module) => ({ default: module.AuthPage })));

// No preloading path needs Backlogs; direct import avoids a redundant memoized loader.
const StoragePage = lazy(() => import('./pages/StoragePage').then((m) => ({ default: m.StoragePage })));
const BacklogPage = lazy(() => import('./pages/BacklogPage'));
const UncompletedTasksPage = lazy(() => import('./pages/UncompletedTasksPage'));
const BucketListPage = lazy(() => import('./pages/BucketListPage'));
const BucketListDetailPage = lazy(() => import('./pages/BucketListDetailPage'));
const FriendCalendarPage = lazy(() =>
  loadFriendCalendarPage().then(({ FriendCalendarPage }) => ({
    default: FriendCalendarPage,
  })),
);
const ChatPage = lazy(() =>
  loadChatPage().then(({ ChatPage }) => ({ default: ChatPage })),
);

function BacklogRoute() {
  const { search } = useLocation();
  return new URLSearchParams(search).get('view') === 'uncompleted'
    ? <UncompletedTasksPage /> : <BacklogPage />;
}

// Both Home and secondary routes render the same accessible loading surface.
// Vary only the original row heights and Home's full-height layout.
const ROUTE_FALLBACK_CLASSES = "min-h-[60vh] bg-[#111111] px-4 py-4 space-y-3";

function RouteShellFallback({ label }: { label: string }) {
  const isHome = label === "HomePage";
  const pageName = label.replace(/Page$/, "");
  const rows = isHome ? ["h-10", "h-24", "h-24", "h-16"] : ["h-10", "h-20", "h-20"];

  return (
    <div
      className={isHome ? `h-full ${ROUTE_FALLBACK_CLASSES}` : ROUTE_FALLBACK_CLASSES}
      role="status"
      aria-label={`Opening ${pageName}`}
    >
      {rows.map((height, index) => (
        <div key={index} className={`${height} rounded-xl bg-[#1A1A1A]`} aria-hidden="true" />
      ))}
      {!isHome && <span className="sr-only">Opening {pageName}</span>}
    </div>
  );
}

function RouteContent({ label, children }: { label: string; children: ReactNode }) {
  return (
    <RouteErrorBoundary label={label}>
      <Suspense fallback={<RouteShellFallback label={label} />}>
        {children}
      </Suspense>
    </RouteErrorBoundary>
  );
}

// Existing protected routes keep their same label, child and error boundary,
// while sharing one stable wrapper rather than 26 identical JSX containers.
function protectedPage(label: string, page: ReactNode) {
  return <RouteContent label={label}>{page}</RouteContent>;
}

const protectedPageElements: Record<ProtectedPageId, ReactNode> = {
  home: protectedPage("HomePage", <HomeRoutePage />),
  backlog: protectedPage("BacklogPage", <BacklogRoute />),
  bucketList: protectedPage("BucketListPage", <BucketListPage />),
  bucketListDetail: protectedPage("BucketListDetailPage", <BucketListDetailPage />),
  explore: protectedPage("ExplorePage", <ExploreRoutePage />),
  friendCalendar: protectedPage("FriendCalendarPage", <FriendCalendarPage />),
  notifications: protectedPage("NotificationsPage", <NotificationsRoutePage />),
  messages: protectedPage("MessagesPage", <MessagesRoutePage />),
  chat: protectedPage("ChatPage", <ChatPage />),
  account: protectedPage("AccountPage", <AccountRoutePage />),
  settings: protectedPage("SettingsPage", <SettingsRoutePage />),
  settingsAccount: protectedPage("SettingsAccountPage", <SettingsRoutePage />),
  settingsData: protectedPage("SettingsDataPage", <SettingsRoutePage />),
  settingsStorage: protectedPage("StoragePage", <StoragePage />),
  settingsAbout: protectedPage("SettingsAboutPage", <SettingsRoutePage />),
  releaseHistory: protectedPage("ReleaseHistoryPage", <ReleaseHistoryRoutePage />),
  preferences: protectedPage("PreferencesPage", <PreferencesRoutePage />),
  preferenceAppearance: protectedPage("PreferencesAppearancePage", <PreferencesRoutePage />),
  preferenceTasks: protectedPage("PreferencesTasksPage", <PreferencesRoutePage />),
  preferenceDayView: protectedPage("PreferencesDayViewPage", <PreferencesRoutePage />),
  preferenceCalendar: protectedPage("PreferencesCalendarPage", <PreferencesRoutePage />),
  preferenceDiary: protectedPage("PreferencesDiaryPage", <PreferencesRoutePage />),
  preferenceSocial: protectedPage("PreferencesSocialPage", <PreferencesRoutePage />),
  preferenceNavigation: protectedPage("PreferencesNavigationPage", <PreferencesRoutePage />),
  notificationSettings: protectedPage("NotificationSettingsPage", <NotificationSettingsRoutePage />),
  profile: protectedPage("ProfilePage", <ProfileRoutePage />),
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/reset-password"
          element={
            <RouteContent label="ResetPasswordPage">
              <ResetPasswordPage />
            </RouteContent>
          }
        />
        <Route
          path="/verify-email"
          element={
            <RouteContent label="VerifyEmailPage">
              <VerifyEmailPage />
            </RouteContent>
          }
        />
        <Route
          path="/login"
          element={
            <RouteContent label="AuthPage">
              <AuthPage />
            </RouteContent>
          }
        />
        <Route
          element={
            <RouteContent label="AppLayout">
              <AppLayout />
            </RouteContent>
          }
        >
          <Route path="/" element={<Navigate to="/home" replace />} />
          {PROTECTED_ROUTES.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={route.kind === 'redirect'
                ? <Navigate to={route.redirectTo} replace />
                : protectedPageElements[route.id]}
            />
          ))}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export function AppWithErrorBoundary() {
  return (
    <ErrorBoundary label="root">
      <App />
      <PwaPromptGate />
    </ErrorBoundary>
  );
}

export default AppWithErrorBoundary;
