import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  User,
  Shield,
  CloudSync,
  SlidersHorizontal,
  Bell,
  Megaphone,
  Info,
  Bug,
  MessageSquare,
  LogOut,
  Database,
  HardDrive,
  Trash2,
  ChevronLeft,
  FileDown,
  RefreshCw,
  History,
  Import,
  BookOpen,
  Dumbbell,
  Search,
} from 'lucide-react';
import { BottomSheet } from '../components/ui/BottomSheet';
import { APPWRITE_PROJECT_ID } from '../lib/appwriteConfig';
const OpenGymSettingsSheet = React.lazy(() => import('../components/modals/OpenGymSettingsSheet'));
const WorkoutCsvImportSheet = React.lazy(() => import('../components/modals/WorkoutCsvImportSheet'));
const WorkoutHistorySheet = React.lazy(() => import('../components/modals/WorkoutHistorySheet'));


import { SettingsRow } from '../components/ui/SettingsRow';
import { PwaAssetProgressView } from '../components/ui/PwaAssetProgressView';
import { useAuth } from '../hooks/useAuth';
import { usePwaLifecycle } from '../hooks/usePwaLifecycle';
import type { PwaUpdateCheckStage } from '../lib/pwaLifecycle';
import { APP_VERSION } from '../lib/appVersion';
import { APP_BUILD_INFO } from '../lib/buildInfo';
import { destroyDatabase } from '../db/database';
import { AccountSettingsSheet } from '../components/modals/AccountSettingsSheet';
import { ChangeEmailSheet } from '../components/modals/ChangeEmailSheet';
import { ChangePasswordSheet } from '../components/modals/ChangePasswordSheet';
import { TwoFactorSheet } from '../components/modals/TwoFactorSheet';
import { ExportDataSheet } from '../components/modals/ExportDataSheet';
import { TodoMateImportSheet } from '../components/modals/TodoMateImportSheet';
import { SyncStatusSheet } from '../components/modals/SyncStatusSheet';
import { BugReportSheet } from '../components/modals/BugReportSheet';
import { SendFeedbackSheet } from '../components/modals/SendFeedbackSheet';
import { useAppearance } from '../hooks/useAppearance';
import { hasExpectedRouteParent, makeRouteParentState } from '../lib/primarySwipeNavigation';
import { searchSettings, useSettingsTargetFocus } from '../lib/settingsSearch';
import { useFeatureEnabled } from '../hooks/useFeatureEnabled';
import {
  getBackupActivity,
  recordBackupActivity,
  type BackupActivity,
} from '../lib/backupActivity';

export const SettingsPage: React.FC<{ previewPathname?: string }> = ({ previewPathname }) => {
  const { user, logout, deleteAccount } = useAuth();
  const {
    openUpdatePrompt,
    checkForUpdate,
    updateAvailable,
    updateVersion,
    assetProgress,
  } = usePwaLifecycle();
  const { mode: appearanceMode } = useAppearance();
  const navigate = useNavigate();
  const location = useLocation();
  const renderPathname = previewPathname ?? location.pathname;
  const view = renderPathname === '/settings/account' ? 'account' : renderPathname === '/settings/data' ? 'data' : renderPathname === '/settings/about' ? 'about' : 'root';
  const settingsSearchEnabled = useFeatureEnabled('mosaic_disable_settings_search');
  const socialEnabled = useFeatureEnabled('mosaic_disable_all_social');
  const todoMateImportEnabled = useFeatureEnabled('mosaic_disable_todomate_import');
  const [searchTerm, setSearchTerm] = useState('');
  const searchResults = searchSettings(searchTerm);
  useSettingsTargetFocus(renderPathname, previewPathname ? '' : location.search);
  const [isClearDataOpen, setIsClearDataOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isClearingData, setIsClearingData] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [isChangeEmailOpen, setIsChangeEmailOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isTwoFactorOpen, setIsTwoFactorOpen] = useState(false);
  const [isExportSheetOpen, setIsExportSheetOpen] = useState(false);
  const [isTodoMateImportOpen, setIsTodoMateImportOpen] = useState(false);
  const [isWorkoutCsvImportOpen, setIsWorkoutCsvImportOpen] = useState(false);
  const [isWorkoutHistoryOpen, setIsWorkoutHistoryOpen] = useState(false);
  const [isOpenGymSettingsOpen, setIsOpenGymSettingsOpen] = useState(false);
  const showOpenGym = APPWRITE_PROJECT_ID === '6ae94a2100014d01f5ed' &&
    import.meta.env.VITE_OPENGYM_ACTIVITY_FUNCTION_ID === 'opengym_activity_preview';
  // Lazy-load each workout sheet on first use; retain the portal through its exit.
  const [workoutCsvImportMounted, setWorkoutCsvImportMounted] = useState(false);
  const [workoutHistoryMounted, setWorkoutHistoryMounted] = useState(false);
  const [isSyncStatusOpen, setIsSyncStatusOpen] = useState(false);
  const [isBugReportOpen, setIsBugReportOpen] = useState(false);
  const [isSendFeedbackOpen, setIsSendFeedbackOpen] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateStage, setUpdateStage] = useState<
    PwaUpdateCheckStage | 'applying' | 'error' | null
  >(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [backupActivityOverride, setBackupActivityOverride] = useState<{
    userId: string;
    activity: BackupActivity;
  } | null>(null);
  const storedBackupActivity = getBackupActivity(user?.$id);
  const backupActivity =
    backupActivityOverride && backupActivityOverride.userId === user?.$id
      ? backupActivityOverride.activity
      : storedBackupActivity;

  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (feedbackTimer.current !== null) clearTimeout(feedbackTimer.current);
  }, []);

  const showFeedback = (msg: string) => {
    if (feedbackTimer.current !== null) clearTimeout(feedbackTimer.current);
    setFeedback(msg);
    feedbackTimer.current = setTimeout(() => {
      feedbackTimer.current = null;
      setFeedback(null);
    }, 2000);
  };

  const formatActivityDate = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(value))
      : 'Never';

  const handleBackupActivity = (
    kind: 'backup' | 'restore',
    completedAt: string
  ) => {
    const userId = user?.$id;
    if (!userId) return;
    setBackupActivityOverride({
      userId,
      activity: recordBackupActivity(userId, kind, completedAt),
    });
  };

  const handleComingSoon = () => showFeedback('Coming soon');

  const handleBack = () => {
    const cameFromMe = view === 'account' && location.state && typeof location.state === 'object' && 'parentPath' in location.state && location.state.parentPath === '/account';
    const parent = view === 'root' || cameFromMe ? '/account' : '/settings';
    if (hasExpectedRouteParent(location.key, location.state, parent)) {
      navigate(-1);
    } else {
      navigate(parent, { replace: true });
    }
  };

  const handleCheckForUpdates = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    setUpdateStage('preparing');
    try {
      const result = await checkForUpdate(setUpdateStage);
      if (result === 'update-available') {
        setUpdateStage('ready');
      } else if (result === 'update-in-progress') {
        setUpdateStage('background-download');
      } else if (result === 'up-to-date') {
        setUpdateStage('up-to-date');
      } else {
        setUpdateStage('unavailable');
      }
    } catch (error) {
      console.error('[SettingsPage] Update check failed:', error);
      setUpdateStage('error');
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = () => {
    // The waiting worker is activated only after shared-modal confirmation.
    openUpdatePrompt();
  };

  const isUpdateReady = updateAvailable || updateStage === 'ready';
  const displayedUpdateStage =
    updateStage === 'error' ||
    updateStage === 'unavailable' ||
    updateStage === 'applying'
      ? updateStage
      : isUpdateReady
        ? 'ready'
        : updateStage;

  const updateStatusMessage =
    displayedUpdateStage === 'preparing'
      ? 'Preparing update check…'
      : displayedUpdateStage === 'checking'
        ? 'Checking for a new version…'
        : displayedUpdateStage === 'update-found'
          ? 'Update found. Preparing download…'
          : displayedUpdateStage === 'downloading'
            ? 'Update found — downloading…'
            : displayedUpdateStage === 'background-download'
              ? 'Update is still preparing. You can keep using Mosaic.'
              : displayedUpdateStage === 'ready'
                ? updateVersion
                  ? `Mosaic v${updateVersion} downloaded. Ready to install.`
                  : 'Update downloaded. Ready to install.'
                : displayedUpdateStage === 'applying'
                  ? 'Installing update…'
              : displayedUpdateStage === 'up-to-date'
                ? 'Mosaic is up to date.'
                : displayedUpdateStage === 'unavailable'
                  ? 'Update checking is unavailable in this browser.'
                  : displayedUpdateStage === 'error'
                    ? 'Could not check for updates. Try again.'
                    : null;

  const clearAuxiliaryOfflineData = async () => {
    const [
      { clearAllPendingImages },
      { clearAllFriendCaches },
      { clearAllCachedOwnProfiles },
      { clearOfflineDataReadiness },
    ] = await Promise.all([
      import('../lib/pendingImages'),
      import('../lib/friendCache'),
      import('../lib/profileCache'),
      import('../lib/offlineReadiness'),
    ]);
    await Promise.all([
      clearAllPendingImages(),
      clearAllFriendCaches(),
    ]);
    clearAllCachedOwnProfiles();
    clearOfflineDataReadiness();
  };

  const handleLogout = async () => {
    const ok = await logout();
    if (ok) {
      navigate('/login', { replace: true });
    } else {
      showFeedback('Sign out failed. Check your connection and try again.');
    }
  };

  const closeDeleteAccount = () => {
    if (isDeletingAccount) return;
    setIsDeleteAccountOpen(false);
    setDeleteConfirmation('');
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== 'DELETE' || isDeletingAccount) return;
    setIsDeletingAccount(true);
    const accepted = await deleteAccount(deleteConfirmation);
    if (!accepted) {
      setIsDeletingAccount(false);
      showFeedback(
        'Account deletion was not accepted. Check your connection and try again.'
      );
      return;
    }
    navigate('/login', { replace: true });
  };

  const handleClearData = async () => {
    setIsClearingData(true);
    try {
      const ok = await logout();
      if (!ok) {
        setIsClearingData(false);
        setIsClearDataOpen(false);
        showFeedback(
          'Could not sign out. Check your connection and try again.'
        );
        return;
      }
      await clearAuxiliaryOfflineData();
      await destroyDatabase();
      window.location.reload();
    } catch (error) {
      console.error('[SettingsPage] Failed to clear data:', error);
      setIsClearingData(false);
      setIsClearDataOpen(false);
    }
  };

  return (
    <div className="mosaic-settings-page flex min-h-full flex-col">
      <div className="mosaic-material-header sticky top-0 z-20 bg-[#111111] px-4 py-3 border-b border-[#333333] flex items-center justify-center relative">
        <button
          type="button"
          onClick={handleBack}
          onPointerDown={(e) => e.stopPropagation()}
          className="mosaic-settings-icon absolute left-4 p-2 rounded-lg text-gray-400 hover:text-white hover:bg-[#2A2A2A] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          aria-label="Back"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h1 className="text-lg font-bold text-white">{view === 'root' ? 'Settings' : view === 'account' ? 'Account' : view === 'data' ? 'Data & Sync' : 'About Mosaic'}</h1>
      </div>
      <div className="flex-1 pb-24">
        {view === 'root' && (
          <div className="px-4 pt-4">
            {settingsSearchEnabled && <><label htmlFor="settings-search" className="sr-only">Search settings</label>
            <div className="mosaic-material-control flex items-center gap-2 rounded-xl border border-[#333333] bg-[#1E1E1E] px-3">
              <Search size={18} className="text-gray-400" aria-hidden="true" />
              <input id="settings-search" type="search" autoComplete="off" value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search settings"
                className="min-w-0 w-full bg-transparent py-3 text-white outline-none placeholder:text-gray-400" />
            </div></>}
            {settingsSearchEnabled && searchTerm.trim() ? (
              <section className="pt-4" aria-label="Settings search results">
                {searchResults.length === 0 && <p className="px-2 py-4 text-sm text-gray-400">No settings found.</p>}
                {searchResults.map((entry) => (
                  <button type="button" key={entry.path + entry.label} onClick={() => navigate(entry.path + '?setting=' + encodeURIComponent(entry.label), { state: makeRouteParentState('/settings') })}
                    className="block w-full rounded-lg px-3 py-3 text-left text-white hover:bg-[#2A2A2A] focus-visible:ring-2 focus-visible:ring-emerald-500/60">
                    <span className="block font-medium">{entry.label}</span>
                    <span className="block text-xs text-gray-400">{entry.breadcrumb}</span>
                  </button>
                ))}
              </section>
            ) : (
              <nav className="pt-2" aria-label="Settings sections">
                <SettingsRow icon={<Shield size={18} aria-hidden="true" />} label="Account" onClick={() => navigate('/settings/account', { state: makeRouteParentState('/settings') })} />
                <SettingsRow icon={<SlidersHorizontal size={18} aria-hidden="true" />} label="Preferences" value={appearanceMode === 'system' ? 'System' : appearanceMode === 'dark' ? 'Dark' : appearanceMode === 'light' ? 'Light' : 'Black'} onClick={() => navigate('/settings/preferences', { state: makeRouteParentState('/settings') })} />
                {socialEnabled && <SettingsRow icon={<Bell size={18} aria-hidden="true" />} label="Notifications" onClick={() => navigate('/settings/notifications', { state: makeRouteParentState('/settings') })} />}
                <SettingsRow icon={<CloudSync size={18} aria-hidden="true" />} label="Data & Sync" onClick={() => navigate('/settings/data', { state: makeRouteParentState('/settings') })} />
                {showOpenGym && <SettingsRow icon={<Dumbbell size={18} aria-hidden="true" />}
                  label="Integrations · OpenGym" value="Read-only pilot"
                  onClick={() => setIsOpenGymSettingsOpen(true)} />}
                <SettingsRow icon={<MessageSquare size={18} aria-hidden="true" />} label="Send feedback" onClick={() => setIsSendFeedbackOpen(true)} />
                <SettingsRow icon={<Info size={18} aria-hidden="true" />} label="About Mosaic" onClick={() => navigate('/settings/about', { state: makeRouteParentState('/settings') })} />
              </nav>
            )}
          </div>
        )}
        {view === 'account' && (
          <>
            <section className="py-2" aria-label="Account">
              <SettingsRow icon={<User size={18} aria-hidden="true" />} label="Profile" onClick={() => navigate('/profile', { state: makeRouteParentState('/settings/account') })} />
              <SettingsRow icon={<Shield size={18} aria-hidden="true" />} label="Account email" value={user?.email} onClick={() => setIsAccountSettingsOpen(true)} />
              <SettingsRow icon={<Shield size={18} aria-hidden="true" />} label="Change password" onClick={() => setIsChangePasswordOpen(true)} />
              <SettingsRow icon={<Shield size={18} aria-hidden="true" />} label="Two-factor authentication" onClick={() => setIsTwoFactorOpen(true)} />
            </section>
            <section className="border-t border-[#333333] py-2" aria-label="Account deletion">
              <h2 className="px-4 pb-1 pt-3 text-sm font-semibold uppercase tracking-wide text-red-400">Danger Zone</h2>
              <SettingsRow icon={<Trash2 size={18} className="text-red-500" aria-hidden="true" />} label="Delete Account" isDestructive showChevron={false} onClick={() => setIsDeleteAccountOpen(true)} />
            </section>
            <div className="px-4 pt-4 pb-8">
              <button type="button" data-setting-label="Sign Out" onClick={handleLogout}
                className="w-full py-2.5 bg-[#1E1E1E] border border-[#333333] rounded-xl text-red-500 font-medium hover:bg-[#2A2A2A] focus-visible:ring-2 focus-visible:ring-emerald-500/60 flex items-center justify-center gap-2">
                <LogOut size={18} aria-hidden="true" />Sign Out
              </button>
            </div>
          </>
        )}
        {view === 'data' && (<>
        <section aria-labelledby="settings-data-heading" className="mosaic-material-panel rounded-xl border-t border-[#333333] py-2">
          <h2 id="settings-data-heading" className="px-4 pb-1 pt-3 text-sm font-semibold uppercase tracking-wide text-gray-400">Data & sync</h2>

          <SettingsRow
            icon={<CloudSync size={18} className="text-blue-500" aria-hidden="true" />}
            label="Sync Status"
            onClick={() => setIsSyncStatusOpen(true)}
          />
          <SettingsRow
            icon={<FileDown size={18} className="text-emerald-500" aria-hidden="true" />}
            label="Backup & Restore"
            onClick={() => setIsExportSheetOpen(true)}
          />
          <div
            aria-label="Backup activity"
            className="pl-[60px] pr-4 -mt-1 pb-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500"
          >
            <span>
              Last backup: {formatActivityDate(backupActivity.lastBackupAt)}
            </span>
            <span>
              Last restore: {formatActivityDate(backupActivity.lastRestoreAt)}
            </span>
          </div>
          <SettingsRow
            icon={<Import size={18} className="text-emerald-400" aria-hidden="true" />}
            label="Import workouts (CSV)"
            onClick={() => {
               setWorkoutCsvImportMounted(true);
               setIsWorkoutCsvImportOpen(true);
             }}
          />
          <SettingsRow
            icon={<Import size={18} className="text-emerald-400" aria-hidden="true" />}
            label="Workout history"
            onClick={() => {
               setWorkoutHistoryMounted(true);
               setIsWorkoutHistoryOpen(true);
             }}
          />
          {todoMateImportEnabled && <SettingsRow
            icon={<Import size={18} className="text-violet-400" aria-hidden="true" />}
            label="Import from TodoMate"
            onClick={() => setIsTodoMateImportOpen(true)}
          />}
        </section>

          <section className="border-t border-[#333333] py-2" aria-label="Device data">
            <h2 className="px-4 pb-1 pt-3 text-sm font-semibold uppercase tracking-wide text-gray-400">This device</h2>
          <SettingsRow
            icon={<HardDrive size={18} className="text-gray-400" aria-hidden="true" />}
            label="Storage"
            onClick={() => navigate("/settings/data/storage", { state: makeRouteParentState("/settings/data") })}
          />
          <SettingsRow
            icon={<Database size={18} className="text-red-500" aria-hidden="true" />}
            label="Clear Local Data"
            isDestructive={true}
            showChevron={false}
            onClick={() => setIsClearDataOpen(true)}
          />

          </section>
        </>)}
        {view === 'about' && (<>
        <section className="border-t border-[#333] py-2" aria-label="Help">
          <SettingsRow icon={<BookOpen size={18} aria-hidden="true" />} label="Replay guided tour"
            onClick={() => navigate('/home', { state: { mosaicTourReplay: true } })} />
        </section>
        <section aria-labelledby="settings-about-heading" className="mosaic-material-panel rounded-xl border-t border-[#333333] py-2">
          <h2 id="settings-about-heading" className="px-4 pb-1 pt-3 text-sm font-semibold uppercase tracking-wide text-gray-400">About Mosaic</h2>

          <details data-setting-label="Version" className="group text-white" data-testid="app-version-details">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-sm px-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/60 [&::-webkit-details-marker]:hidden">
              <span className="text-base font-medium">Version</span>
              <span className="flex items-center gap-2">
                <span className="text-sm text-gray-400">{APP_VERSION}</span>
                <span aria-hidden="true" className="text-gray-500 transition-transform group-open:rotate-180">▾</span>
              </span>
            </summary>
            <div
              data-testid="app-build-info"
              className="px-4 pb-3 text-xs text-gray-500"
            >
              <div>backend: {APP_BUILD_INFO.backend}</div>
              <div>branch: {APP_BUILD_INFO.branch ?? 'local'}</div>
              <div>
                commit: {APP_BUILD_INFO.commitShort ?? APP_BUILD_INFO.buildId}
              </div>
              {APP_BUILD_INFO.commitMessage && (
                <details className="mt-0.5">
                  <summary className="cursor-pointer truncate rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60">
                    message: {APP_BUILD_INFO.commitMessage.split(/\r?\n/, 1)[0]}
                  </summary>
                  <div className="mt-2 whitespace-pre-wrap break-words text-xs text-gray-400">
                    {APP_BUILD_INFO.commitMessage}
                  </div>
                </details>
              )}
            </div>
          </details>
          <SettingsRow
            icon={<History size={18} className="text-gray-400" aria-hidden="true" />}
            label="Release history"
            onClick={() => navigate('/settings/releases', { state: makeRouteParentState('/settings') })}
          />
          <SettingsRow
            icon={<RefreshCw size={18} className="text-emerald-500" aria-hidden="true" />}
            label={isUpdateReady ? 'Update now' : 'Check for Updates'}
            value={isUpdateReady ? (updateVersion ? `v${updateVersion}` : 'Ready') : undefined}
            showChevron={false}
            onClick={isUpdateReady ? handleApplyUpdate : handleCheckForUpdates}
          />
          {(updateStatusMessage || (assetProgress && !isUpdateReady)) && (
            <div
              role="status"
              aria-live="polite"
              data-testid="update-check-status"
              className="px-4 pb-3 text-sm text-gray-400"
            >
              <div className="flex items-center gap-2">
                {(isCheckingUpdate || displayedUpdateStage === 'background-download') && (
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-gray-500 border-t-transparent animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{updateStatusMessage ?? 'App update in progress…'}</span>
              </div>
              {assetProgress && !isUpdateReady && displayedUpdateStage !== 'error' && (
                <PwaAssetProgressView progress={assetProgress} />
              )}
            </div>
          )}
          <SettingsRow icon={<MessageSquare size={18} aria-hidden="true" />} label="Send feedback" onClick={() => setIsSendFeedbackOpen(true)} />
          <SettingsRow icon={<Bug size={18} aria-hidden="true" />} label="Report a bug" onClick={() => setIsBugReportOpen(true)} />
          <SettingsRow icon={<Megaphone size={18} aria-hidden="true" />} label="Announcements" value="Coming soon" onClick={handleComingSoon} />
          <a data-setting-label="GitHub repository" href="https://github.com/carlers/mosaic-life-tracker" target="_blank" rel="noopener noreferrer" className="block px-4 py-3 text-base font-medium text-white hover:bg-[#2A2A2A] focus-visible:ring-2 focus-visible:ring-emerald-500/60">GitHub repository</a>
        </section>

        </>)}
      </div>
      <BottomSheet
        isOpen={isDeleteAccountOpen}
        onClose={closeDeleteAccount}
        title="Delete Account"
        height="auto"
        isLocked={isDeletingAccount}
        preventDismiss={isDeletingAccount}
      >
        <div className="pt-2 pb-8 px-4">
          <p className="text-gray-300 text-sm text-center leading-relaxed">
            Permanently delete your Mosaic login and live Mosaic data from
            Appwrite, including tasks, diary entries, profile, friends, photos,
            and messages exchanged with friends.
          </p>
          <p className="mt-3 text-xs text-gray-400 text-center leading-relaxed">
            This cannot be undone. Once accepted, deletion continues on the
            server even if you close Mosaic. Other signed-in devices will lose
            access when they reconnect.
          </p>
          <div className="mt-5">
            <label
              htmlFor="delete-account-confirmation"
              className="mb-1.5 block text-xs font-medium text-gray-400"
            >
              Type DELETE to confirm
            </label>
            <input
              id="delete-account-confirmation"
              aria-label="Type DELETE to confirm"
              type="text"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              disabled={isDeletingAccount}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="DELETE"
              className="w-full rounded-xl border border-[#3A3A3A] bg-[#171717] px-3.5 py-3 text-white outline-none transition focus:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:opacity-50"
            />
          </div>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={closeDeleteAccount}
              disabled={isDeletingAccount}
              className="flex-1 py-3 bg-[#2A2A2A] rounded-xl text-white font-medium disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              disabled={
                isDeletingAccount || deleteConfirmation !== 'DELETE'
              }
              className="flex-1 py-3 bg-red-500 rounded-xl text-white font-medium disabled:opacity-40"
            >
              {isDeletingAccount ? 'Deleting…' : 'Delete Account'}
            </button>
          </div>
        </div>
      </BottomSheet>
      <BottomSheet
        isOpen={isClearDataOpen}
        onClose={() => setIsClearDataOpen(false)}
        title="Clear Local Data"
        height="auto"
      >
        <div className="pt-2 pb-8 px-4">
          <p className="text-gray-300 text-sm text-center mb-6 leading-relaxed">
            Are you sure you want to clear all local data? This will delete your
            offline database and log you out. This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setIsClearDataOpen(false)}
              disabled={isClearingData}
              className="flex-1 py-3 bg-[#2A2A2A] rounded-xl text-white font-medium hover:bg-[#333333] transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleClearData}
              disabled={isClearingData}
              className="flex-1 py-3 bg-red-500 rounded-xl text-white font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
            >
              {isClearingData ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Clearing...
                </>
              ) : (
                'Clear Data'
              )}
            </button>
          </div>
        </div>
      </BottomSheet>
      <AccountSettingsSheet
        isOpen={isAccountSettingsOpen}
        onClose={() => setIsAccountSettingsOpen(false)}
        onOpenChangeEmail={() => setIsChangeEmailOpen(true)}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
        currentEmail={user?.email || ''}
      />
      <ChangeEmailSheet
        isOpen={isChangeEmailOpen}
        onClose={() => setIsChangeEmailOpen(false)}
        onSuccess={() => showFeedback('Email updated successfully')}
        currentEmail={user?.email || ''}
      />
      <TwoFactorSheet isOpen={isTwoFactorOpen} onClose={() => setIsTwoFactorOpen(false)} />
      <ChangePasswordSheet
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        onSuccess={() => showFeedback('Password updated successfully')}
      />
      <ExportDataSheet
        isOpen={isExportSheetOpen}
        onClose={() => setIsExportSheetOpen(false)}
        onSuccess={showFeedback}
        onBackupComplete={(completedAt) =>
          handleBackupActivity('backup', completedAt)
        }
        onRestoreComplete={(completedAt) =>
          handleBackupActivity('restore', completedAt)
        }
      />
      <TodoMateImportSheet
        isOpen={isTodoMateImportOpen}
        onClose={() => setIsTodoMateImportOpen(false)}
        onSuccess={showFeedback}
      />
      <React.Suspense fallback={null}>
        {showOpenGym && <OpenGymSettingsSheet isOpen={isOpenGymSettingsOpen}
          onClose={() => setIsOpenGymSettingsOpen(false)} />}
        {workoutCsvImportMounted && (
          <WorkoutCsvImportSheet
            isOpen={isWorkoutCsvImportOpen}
            onClose={() => setIsWorkoutCsvImportOpen(false)}
          />
        )}
        {workoutHistoryMounted && (
          <WorkoutHistorySheet isOpen={isWorkoutHistoryOpen}
            onClose={() => setIsWorkoutHistoryOpen(false)} />
        )}
      </React.Suspense>
      <SyncStatusSheet
        isOpen={isSyncStatusOpen}
        onClose={() => setIsSyncStatusOpen(false)}
      />
      <SendFeedbackSheet isOpen={isSendFeedbackOpen} onClose={() => setIsSendFeedbackOpen(false)} userId={user?.$id ?? null} />
      <BugReportSheet isOpen={isBugReportOpen} onClose={() => setIsBugReportOpen(false)} userId={user?.$id ?? null} />
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] bg-[#2A2A2A] border border-[#444444] text-white text-sm px-5 py-2.5 rounded-full shadow-lg backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          {feedback}
        </div>
      )}
    </div>
  );
};
