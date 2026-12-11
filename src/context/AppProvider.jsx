import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../hooks/useTranslation';
import { firebaseReady } from '../services/firebase';
import {
  getCurrentUser,
  signIn as authSignIn,
  signInAsDemo,
  signInForProfile,
  signOutUser,
  signUp as authSignUp,
  subscribeToAuth,
} from '../services/authService';
import {
  deleteAssessment as deleteAssessmentRecord,
  deleteUpload as deleteUploadRecord,
  listAssessments,
  listUploads,
  loadDemoProfileByEmail,
  loadProfile,
  saveAssessment as saveAssessmentRecord,
  saveProfile as saveProfileRecord,
} from '../services/dataService';
import { readLocal, writeLocal } from '../services/localStore';
import { revokeScanPreview } from '../services/storageService';
import { buildDietPlan, buildDoctorGuidance, buildUnderstanding, findUrgentFlags } from '../utils/helpers';

export const AppContext = createContext(null);

const DRAFT_KEY = 'nutricare.draft';
const PROFILE_KEY = 'nutricare.demo.profile';
const emptyDraft = { sectorId: '', answers: {}, additionalSymptoms: '', foodPreferences: [] };

export function AppProvider({ children }) {
  const { t } = useTranslation();
  const [user, setUser] = useState(() => getCurrentUser());
  const [profile, setProfile] = useState(() => readLocal(PROFILE_KEY, null));
  const [draft, setDraftState] = useState(() => ({ ...emptyDraft, ...readLocal(DRAFT_KEY, {}) }));
  const [assessments, setAssessments] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [dataError, setDataError] = useState(false);

  useEffect(() => subscribeToAuth(setUser), []);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    writeLocal(DRAFT_KEY, draft);
  }, [draft]);

  const refreshData = useCallback(async (activeUser) => {
    const target = activeUser || user;
    if (!target) {
      setAssessments([]);
      setUploads([]);
      setDataError(false);
      return;
    }
    try {
      const [assessmentList, uploadList] = await Promise.all([
        listAssessments(target),
        listUploads(target),
      ]);
      setAssessments(assessmentList || []);
      setUploads(uploadList || []);
      setDataError(false);
    } catch (error) {
      console.warn('[NUTRICARE] Could not refresh history.', error);
      setDataError(true);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadProfile(user)
      .then((stored) => {
        if (stored) setProfile(stored);
      })
      .catch((error) => {
        console.warn('[NUTRICARE] Profile load failed.', error);
        setDataError(true);
      });
    refreshData(user);
  }, [user, refreshData]);

  const updateDraft = useCallback((patch) => {
    setDraftState((previous) => ({ ...previous, ...patch }));
  }, []);

  const registerProfile = useCallback(
    async (values) => {
      setBusy(true);
      try {
        let activeUser = user;
        if (!activeUser) {
          activeUser = await signInForProfile();
          setUser(activeUser);
        }
        const saved = await saveProfileRecord(activeUser, values);
        setProfile(saved);
        writeLocal(PROFILE_KEY, saved);
        return true;
      } catch (error) {
        console.error('[NUTRICARE] Profile save failed.', error);
        notify(t('common.error'), 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [user, notify, t],
  );

  const login = useCallback(
    async (email, password) => {
      setBusy(true);
      try {
        const activeUser = await authSignIn(email, password);
        setUser(activeUser);
        let stored = await loadProfile(activeUser);
        if (!stored) stored = await loadDemoProfileByEmail(email);
        if (stored) {
          setProfile(stored);
          writeLocal(PROFILE_KEY, stored);
        }
        notify(t('auth.signedIn'));
        return true;
      } catch (error) {
        console.warn('[NUTRICARE] Login failed.', error);
        notify(
          error?.code === 'auth/invalid-credential' || error?.message === 'DEMO_USER_NOT_FOUND'
            ? t('auth.loginError')
            : t('common.error'),
          'error',
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [notify, t],
  );

  const registerAccount = useCallback(
    async (email, password) => {
      setBusy(true);
      try {
        const activeUser = await authSignUp(email, password);
        setUser(activeUser);
        notify(t('auth.created'));
        return true;
      } catch (error) {
        notify(error?.message === 'DEMO_EMAIL_EXISTS' ? t('auth.accountError') : t('common.error'), 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [notify, t],
  );

  const demoLogin = useCallback(() => {
    const activeUser = signInAsDemo();
    setUser(activeUser);
    notify(t('auth.demoWelcome'));
  }, [notify, t]);

  const logout = useCallback(async () => {
    try {
      await signOutUser();
    } catch (error) {
      console.warn('[NUTRICARE] Sign out failed.', error);
    }
    setUser(null);
    setProfile(null);
    setAssessments([]);
    setUploads([]);
    writeLocal(PROFILE_KEY, null);
    notify(t('auth.signedOut'));
  }, [notify, t]);

  const saveAssessment = useCallback(async () => {
    if (!user) return null;
    setBusy(true);
    try {
      const record = await saveAssessmentRecord(user, {
        profile,
        sectorId: draft.sectorId,
        answers: draft.answers,
        additionalSymptoms: draft.additionalSymptoms,
        foodPreferences: draft.foodPreferences,
        understanding: buildUnderstanding(t, draft.sectorId),
        dietPlan: buildDietPlan(t, draft.sectorId),
        doctorGuidance: buildDoctorGuidance(t, draft.sectorId),
        urgentFlags: findUrgentFlags(draft.sectorId, draft.answers, draft.additionalSymptoms),
      });
      await refreshData(user);
      notify(t('report.saved'));
      return record;
    } catch (error) {
      console.error('[NUTRICARE] Assessment save failed.', error);
      notify(t('report.saveFailed'), 'error');
      return null;
    } finally {
      setBusy(false);
    }
  }, [user, profile, draft, t, refreshData, notify]);

  const removeAssessment = useCallback(
    async (id) => {
      try {
        await deleteAssessmentRecord(user, id);
        await refreshData(user);
        notify(t('history.deleted'));
      } catch (error) {
        notify(t('history.deleteFailed'), 'error');
      }
    },
    [user, refreshData, notify, t],
  );

  const removeUpload = useCallback(
    async (record) => {
      try {
        await deleteUploadRecord(user, record.id);
        revokeScanPreview(record);
        await refreshData(user);
        notify(t('scanner.deleted'));
      } catch (error) {
        notify(t('common.error'), 'error');
      }
      return record;
    },
    [user, refreshData, notify, t],
  );

  const value = useMemo(
    () => ({
      user,
      profile,
      draft,
      updateDraft,
      registerProfile,
      registerAccount,
      login,
      demoLogin,
      logout,
      assessments,
      uploads,
      refreshData,
      refreshHistory: refreshData,
      saveAssessment,
      removeAssessment,
      removeUpload,
      busy,
      setBusy,
      toast,
      notify,
      dataError,
      demoMode: !firebaseReady,
    }),
    [
      user, profile, draft, updateDraft, registerProfile, registerAccount, login, demoLogin, logout,
      assessments, uploads, refreshData, saveAssessment, removeAssessment, removeUpload, busy, toast, notify, dataError,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
