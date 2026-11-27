import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BarChart3,
  Download,
  FileText,
  LogIn,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { ExportTab } from '../components/admin/ExportTab';
import { ResponsesTab } from '../components/admin/ResponsesTab';
import { StatisticsTab } from '../components/admin/StatisticsTab';
import { MidwiferyLogo } from '../components/MidwiferyLogo';
import {
  auth,
  checkRedirectSignIn,
  signInWithGoogle,
  signOutUser,
  subscribeAdminData,
} from '../lib/firebase';
import { ADMIN_EMAIL, ADMIN_UID } from '../lib/surveyLogic';
import { SurveyResponseDoc } from '../types/survey';

type AdminTab = 'responses' | 'statistics' | 'export';

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const hasGate =
    typeof window !== 'undefined' &&
    sessionStorage.getItem('lms_admin_gate') === '1';

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('responses');
  const [responses, setResponses] = useState<SurveyResponseDoc[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasGate) return;
    checkRedirectSignIn().catch(() => {});
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, [hasGate]);

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.uid === ADMIN_UID &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (!hasGate || !isAuthorizedAdmin) return;
    setDataLoading(true);
    setDataError(null);
    const unsub = subscribeAdminData(
      (list) => {
        setResponses(list);
        setDataLoading(false);
      },
      (err) => {
        setDataError(err.message || 'تعذر قراءة البيانات من Firestore.');
        setDataLoading(false);
      }
    );
    return () => unsub();
  }, [hasGate, isAuthorizedAdmin]);

  // Silent redirect if entered directly without passing the 8-tap + passcode gate
  if (!hasGate) {
    return <Navigate to="/" replace />;
  }

  const handleLogout = async () => {
    sessionStorage.removeItem('lms_admin_gate');
    await signOutUser().catch(() => {});
    navigate('/', { replace: true });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('تعذر تسجيل الدخول باستخدام Google.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] p-6 flex items-center justify-center">
        <div className="w-full max-w-md h-48 rounded-[24px] skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-8 shadow-[var(--card-shadow)] text-center space-y-5">
          <div className="flex justify-center">
            <MidwiferyLogo size="md" showTitle={false} />
          </div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            لوحة تحكم الباحث
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            سجّل الدخول بحساب Google المصرّح له لعرض الردود والإحصائيات.
          </p>
          {authError && (
            <p className="text-xs text-[var(--status-error)]">{authError}</p>
          )}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full min-h-[48px] px-5 rounded-[14px] bg-[var(--accent-dark)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95"
          >
            <LogIn className="w-4 h-4" />
            <span>تسجيل الدخول باستخدام Google</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-8 shadow-[var(--card-shadow)] text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--status-error)]/15 text-[var(--status-error)] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            ليس لديك صلاحية
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            هذا الحساب غير مخوّل للاطلاع على بيانات الباحثين.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[48px] px-5 rounded-[14px] bg-[var(--accent-dark)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <MidwiferyLogo size="sm" showTitle />
            <span className="hidden md:inline text-xs text-[var(--text-secondary)]">
              · لوحة الباحث
            </span>
          </div>

          <nav
            className="hidden sm:flex items-center gap-1 p-1 bg-[var(--bg-subtle)] rounded-xl"
            aria-label="تبويبات لوحة التحكم"
          >
            {(
              [
                ['responses', 'الردود', FileText],
                ['statistics', 'الإحصائيات', BarChart3],
                ['export', 'التصدير', Download],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === key
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-dark)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>

        {/* Mobile Tab Strip */}
        <div className="sm:hidden px-4 pb-2.5 grid grid-cols-3 gap-1.5">
          {(
            [
              ['responses', 'الردود'],
              ['statistics', 'الإحصائيات'],
              ['export', 'التصدير'],
            ] as Array<[AdminTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`min-h-[38px] rounded-xl text-xs font-medium transition-colors ${
                activeTab === key
                  ? 'bg-[var(--accent-dark)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {dataError && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-[var(--status-error)]/10 text-[var(--status-error)] px-4 py-3 text-sm"
          >
            {dataError}
          </div>
        )}

        {activeTab === 'responses' && (
          <ResponsesTab responses={responses} loading={dataLoading} />
        )}
        {activeTab === 'statistics' && (
          <StatisticsTab responses={responses} loading={dataLoading} />
        )}
        {activeTab === 'export' && <ExportTab responses={responses} />}
      </main>
    </div>
  );
};

export default AdminPage;
