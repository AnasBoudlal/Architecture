import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { validateLoginPassword } from '../lib/password';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from 'sonner';
import { Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { passkeyApi } from '../api/passkeyApi';
import { GoogleIcon, GitHubIcon, PasskeyIcon } from '../components/AuthIcons';
import { LiquidGlass } from '@/components/ui/liquid-glass';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const { login, verify2Fa, setUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const justVerified = searchParams.get('verified') === '1';
  const oauthError = searchParams.get('error');
  const oauthMfaPrompt = searchParams.get('mfa') === '1';

  // 2FA challenge state (supports both password login & OAuth httpOnly mfa_token cookie)
  const [mfaRequired, setMfaRequired] = useState<boolean>(oauthMfaPrompt);
  const [mfaToken, setMfaToken] = useState<string | undefined>(undefined);
  const [mfaCode, setMfaCode] = useState('');
  const [isVerifyingMfa, setIsVerifyingMfa] = useState(false);

  useEffect(() => {
    if (oauthError) {
      toast.error(oauthError);
    }
  }, [oauthError]);

  useEffect(() => {
    if (oauthMfaPrompt) {
      setMfaRequired(true);
    }
  }, [oauthMfaPrompt]);

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else {
      const pwError = validateLoginPassword(password);
      if (pwError) newErrors.password = pwError;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      const outcome = await login(email, password);
      if (outcome?.mfaRequired) {
        setMfaRequired(true);
        setMfaToken(outcome.mfaToken);
        toast.info('Enter your 6-digit authenticator code or recovery code');
        return;
      }
      toast.success('Login successful!');
      navigate('/', { replace: true });
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, 'Login failed'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = mfaCode.trim();
    if (!cleaned) {
      toast.error('Verification code is required');
      return;
    }

    setIsVerifyingMfa(true);
    try {
      await verify2Fa(cleaned, mfaToken);
      toast.success('Two-factor verification successful!');
      navigate('/', { replace: true });
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, 'Invalid two-factor code'));
    } finally {
      setIsVerifyingMfa(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setIsPasskeyLoading(true);
    try {
      const authUser = await passkeyApi.loginWithPasskey(email.trim() || undefined);
      setUser(authUser);
      toast.success('Signed in with Passkey!');
      navigate('/', { replace: true });
    } catch (error: any) {
      if (error?.name === 'NotAllowedError') {
        return;
      }
      toast.error(apiErrorMessage(error, 'Passkey login failed'));
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-5">
      <LiquidGlass
        variant="pill"
        radius={22}
        depth={1.8}
        blur={1.5}
        dispersion={1.1}
        specular={0.95}
        className="inline-flex items-center gap-3 px-4 py-2.5 rounded-[22px]"
      >
        <img
          src="/logo.png"
          alt="Clean Architecture"
          className="w-8 h-8 rounded-lg object-contain"
        />
        <span className="font-bold text-slate-950 dark:text-white text-sm tracking-tight pr-1">
          Clean Architecture
        </span>
      </LiquidGlass>

      <LiquidGlass
        variant="panel"
        radius={30}
        depth={1.35}
        blur={3.6}
        dispersion={0.8}
        specular={0.92}
        className="p-8 rounded-[30px] w-full max-w-md"
      >
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
            {mfaRequired ? 'Two-Factor Verification' : 'Welcome Back'}
          </h1>
          <p className="text-slate-700 dark:text-slate-200 mt-1.5 text-sm">
            {mfaRequired
              ? 'Enter the 6-digit code from your authenticator app or a recovery code.'
              : 'Sign in to your account'}
          </p>
          {!mfaRequired && (
            <button
              type="button"
              onClick={() => {
                setEmail('admin@demo.local');
                setPassword('Admin1234!');
                setErrors({});
              }}
              className="liquid-glass-pill mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-slate-800 dark:text-slate-100 hover:scale-[1.02] transition-transform cursor-pointer"
            >
              Demo Admin: <span className="font-mono">admin@demo.local</span> (click to fill)
            </button>
          )}
          {justVerified && !mfaRequired && (
            <p className="text-emerald-900 dark:text-emerald-200 bg-emerald-50/85 dark:bg-emerald-950/60 border border-emerald-300/80 rounded-2xl text-sm mt-4 px-3 py-2 backdrop-blur-sm">
              Email verified — sign in to continue.
            </p>
          )}
        </div>

        {mfaRequired ? (
          <form onSubmit={handleMfaSubmit} className="space-y-5">
            <div>
              <label htmlFor="mfa-code" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                Authenticator or Recovery Code
              </label>
              <input
                id="mfa-code"
                name="mfaCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456 or A1B2C3D4E5-F6A7B8C9D0"
                className="liquid-input w-full px-4 py-2.5 rounded-2xl font-mono text-sm tracking-wider"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isVerifyingMfa}
              className="liquid-btn-primary w-full py-2.5 rounded-2xl font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isVerifyingMfa ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Verify & Sign In
            </button>

            <button
              type="button"
              onClick={() => {
                setMfaRequired(false);
                setMfaToken(undefined);
                setMfaCode('');
              }}
              className="w-full py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.email ? 'border-red-500' : ''}`}
                  placeholder="you@example.com"
                />
                {errors.email && (
                  <p id="email-error" role="alert" className="text-red-700 dark:text-red-300 text-xs mt-1.5 font-semibold">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white underline-offset-2 hover:underline transition-colors">
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.password ? 'border-red-500' : ''}`}
                  placeholder="••••••••"
                />
                {errors.password && (
                  <p id="password-error" role="alert" className="text-red-700 dark:text-red-300 text-xs mt-1.5 font-semibold">
                    {errors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || isPasskeyLoading}
                className="liquid-btn-primary w-full py-2.5 rounded-2xl font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Sign In
              </button>
            </form>

            <button
              type="button"
              onClick={handlePasskeyLogin}
              disabled={isPasskeyLoading || isLoading}
              aria-label="Continue with Passkey"
              className="liquid-glass-pill w-full mt-3 text-slate-900 dark:text-white py-2.5 rounded-2xl font-semibold disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isPasskeyLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PasskeyIcon size={18} className="text-slate-800 dark:text-slate-100" />
              )}
              Continue with Passkey
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-900/15 dark:border-white/20" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="liquid-glass-pill px-3 py-0.5 rounded-full text-slate-700 dark:text-slate-200 font-semibold tracking-wider text-[11px]">
                  Or continue with
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <a
                href="/api/v1/auth/oauth/google/url?redirect=true"
                aria-label="Sign in with Google"
                className="liquid-glass-pill flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-slate-900 dark:text-white"
              >
                <GoogleIcon size={18} />
                <span>Google</span>
              </a>
              <a
                href="/api/v1/auth/oauth/github/url?redirect=true"
                aria-label="Sign in with GitHub"
                className="liquid-glass-pill flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-slate-900 dark:text-white"
              >
                <GitHubIcon size={18} />
                <span>GitHub</span>
              </a>
            </div>

            <p className="text-center mt-6 text-slate-700 dark:text-slate-200 text-sm">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="text-slate-950 dark:text-white font-bold underline-offset-2 hover:underline">
                Sign up
              </Link>
            </p>
          </>
        )}
      </LiquidGlass>
    </div>
  );
}
