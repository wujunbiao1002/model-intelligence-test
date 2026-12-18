'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { AlertTriangle, LogIn, RefreshCw } from 'lucide-react';
import { AUTH_INVALIDATED, initializeSub2ApiSession, resetSession, sameHost, type Sub2ApiSession } from '@/lib/sub2api-client';
import { LoginRequiredError } from '@/lib/url-auth';

const SessionContext = createContext<Sub2ApiSession | null>(null);
export function useSub2ApiSession(): Sub2ApiSession {
  const session = useContext(SessionContext);
  if (!session) throw new LoginRequiredError();
  return session;
}

export default function AuthInitializer({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Sub2ApiSession | null>(null);
  const [failure, setFailure] = useState<{ message: string; loginRequired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let revision = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function verify() {
      const current = ++revision;
      try {
        const next = await initializeSub2ApiSession();
        if (current === revision) setSession(next);
      } catch (error) {
        if (current !== revision) return;
        resetSession();
        setFailure({
          message: error instanceof Error ? error.message : '登录检查失败，请重试',
          loginRequired: error instanceof LoginRequiredError,
        });
      }
    }

    function recheck() {
      if (sameHost()) return;
      revision++;
      clearTimeout(timer);
      resetSession();
      setSession(null);
      setFailure(null);
      // 主站可能在同一次登录中依次写入用户和令牌。
      timer = setTimeout(verify, 0);
    }
    function changed(event: StorageEvent) {
      if (event.key === null || event.key === 'auth_user' || event.key === 'auth_token') recheck();
    }
    function visible() {
      if (!document.hidden) recheck();
    }
    function invalidate() {
      revision++;
      clearTimeout(timer);
      setSession(null);
      setFailure({ message: '登录已失效，请重新登录 TokenHub', loginRequired: true });
    }

    window.addEventListener('storage', changed);
    window.addEventListener('focus', visible);
    window.addEventListener('pageshow', visible);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener(AUTH_INVALIDATED, invalidate);
    timer = setTimeout(verify, 0);
    return () => {
      revision++;
      clearTimeout(timer);
      resetSession();
      window.removeEventListener('storage', changed);
      window.removeEventListener('focus', visible);
      window.removeEventListener('pageshow', visible);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener(AUTH_INVALIDATED, invalidate);
    };
  }, [attempt]);

  if (failure) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="w-full max-w-md space-y-5 text-center">
          <AlertTriangle size={32} className="mx-auto text-amber-600" />
          <h1 className="text-xl font-semibold">{failure.loginRequired ? '请登录 TokenHub' : '暂时无法进入测试站'}</h1>
          <p role="alert" className="break-words text-sm text-muted">{failure.message}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => { setFailure(null); setAttempt((value) => value + 1); }}
              className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-foreground hover:bg-line/50"><RefreshCw size={16} />重试</button>
            <a href="/login" target="_top" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-white hover:bg-accent/90">
              <LogIn size={16} />前往登录
            </a>
          </div>
        </div>
      </main>
    );
  }
  if (!session || session.signal.aborted) return <div role="status" className="flex h-screen items-center justify-center text-muted">正在验证登录状态...</div>;
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
