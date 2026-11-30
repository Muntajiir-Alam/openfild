import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { AuthShell } from './AuthShell';
import { AuthScreenMode, setAuthMode } from './authSlice';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

export function AuthView() {
  const dispatch = useAppDispatch();
  const authMode = useAppSelector((state) => state.auth.authMode);
  const [loginNotice, setLoginNotice] = useState<{
    email?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const nextMode: AuthScreenMode =
        window.location.pathname === '/register' ? 'register' : 'login';
      dispatch(setAuthMode(nextMode));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [dispatch]);

  const handleSwitchMode = useCallback(
    (nextMode: AuthScreenMode) => {
      if (nextMode === 'register') {
        setLoginNotice(null);
      }
      dispatch(setAuthMode(nextMode));
      const targetPath = nextMode === 'register' ? '/register' : '/login';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    },
    [dispatch],
  );

  const handleRegistrationSuccess = useCallback(
    (registeredEmail: string) => {
      setLoginNotice({
        email: registeredEmail,
        message: 'Account created successfully! Please sign in to continue.',
      });
      dispatch(setAuthMode('login'));
      if (window.location.pathname !== '/login') {
        window.history.pushState({}, '', '/login');
      }
    },
    [dispatch],
  );

  return (
    <AuthShell
      mode={authMode}
      onSwitchMode={handleSwitchMode}
      title={authMode === 'login' ? 'Welcome back' : 'Create your studio account'}
      subtitle={
        authMode === 'login'
          ? 'Sign in with your email and password to access Openfild.'
          : 'Set up your creator profile to launch automated video pipelines.'
      }
    >
      {authMode === 'login' ? (
        <LoginPage
          onSwitchMode={handleSwitchMode}
          initialEmail={loginNotice?.email}
          noticeMessage={loginNotice?.message ?? null}
        />
      ) : (
        <RegisterPage
          onSwitchMode={handleSwitchMode}
          onRegistrationSuccess={handleRegistrationSuccess}
        />
      )}
    </AuthShell>
  );
}
