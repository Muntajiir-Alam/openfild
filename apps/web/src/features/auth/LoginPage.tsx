import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { useAppDispatch } from '@/app/store';
import { useLoginMutation } from './authApi';
import { extractAuthErrorMessage } from './authErrors';
import { AuthScreenMode, setCredentials } from './authSlice';
import { resetWorkspaceSession } from './resetWorkspace';

interface LoginPageProps {
  onSwitchMode: (mode: AuthScreenMode) => void;
  initialEmail?: string;
  noticeMessage?: string | null;
}

export function LoginPage({
  onSwitchMode,
  initialEmail = '',
  noticeMessage = null,
}: LoginPageProps) {
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    try {
      const auth = await login({ email: trimmedEmail, password }).unwrap();
      resetWorkspaceSession(dispatch);
      dispatch(setCredentials(auth));
    } catch (err) {
      setErrorMessage(
        extractAuthErrorMessage(err, 'Unable to sign in. Please check your credentials.'),
      );
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {noticeMessage && !errorMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#22C55E]/35 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#15803D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
          <span>{noticeMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/30 bg-red-50 px-4 py-3 text-xs font-medium text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="login-email"
          className="mb-1.5 block text-xs font-semibold text-gray-700"
        >
          Email Address
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@studio.com"
            className="w-full rounded-xl border border-[#E6EBE8] bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/20"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="login-password"
          className="mb-1.5 block text-xs font-semibold text-gray-700"
        >
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-xl border border-[#E6EBE8] bg-white py-2.5 pl-10 pr-11 text-sm text-gray-900 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 transition hover:text-gray-700"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0C140F] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#152019] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
            Signing in...
          </>
        ) : (
          <>
            Sign In to Openfild
            <ArrowRight className="h-4 w-4 text-[#22C55E]" />
          </>
        )}
      </button>

      <p className="pt-2 text-center text-xs text-[#6B7280]">
        Don&apos;t have an account yet?{' '}
        <button
          type="button"
          onClick={() => onSwitchMode('register')}
          className="font-semibold text-[#15803D] transition hover:text-[#22C55E] hover:underline"
        >
          Create one
        </button>
      </p>
    </form>
  );
}
