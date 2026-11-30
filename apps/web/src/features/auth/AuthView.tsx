import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { AuthShell } from './AuthShell';
import { AuthScreenMode, setAuthMode } from './authSlice';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

export function AuthView() {
  const dispatch = useAppDispatch();
  const authMode = useAppSelector((state) => state.auth.authMode);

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
      dispatch(setAuthMode(nextMode));
      const targetPath = nextMode === 'register' ? '/register' : '/login';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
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
        <LoginPage onSwitchMode={handleSwitchMode} />
      ) : (
        <RegisterPage onSwitchMode={handleSwitchMode} />
      )}
    </AuthShell>
  );
}
