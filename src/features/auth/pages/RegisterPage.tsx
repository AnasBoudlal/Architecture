import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { validatePassword } from '../lib/password';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { GoogleIcon, GitHubIcon } from '../components/AuthIcons';
import { LiquidGlass } from '@/components/ui/liquid-glass';

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; confirmPassword?: string }>({});
  const { register } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const validate = () => {
    const newErrors: { name?: string; email?: string; password?: string; confirmPassword?: string } = {};

    if (!name) {
      newErrors.name = 'Name is required';
    } else if (name.length < 3) {
      newErrors.name = 'Name must be at least 3 characters';
    }

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else {
      const pwError = validatePassword(password);
      if (pwError) newErrors.password = pwError;
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      await register(name, email, password, confirmPassword);
      toast.success('Account created successfully!');
      navigate('/', { replace: true });
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, 'Registration failed'));
    } finally {
      setIsLoading(false);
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
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white tracking-tight">Create Account</h1>
          <p className="text-slate-700 dark:text-slate-200 mt-1.5 text-sm">Join us today</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
              Full Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.name ? 'border-red-500' : ''}`}
              placeholder="John Doe"
            />
            {errors.name && <p className="text-red-700 dark:text-red-300 text-xs mt-1 font-semibold">{errors.name}</p>}
          </div>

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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.email ? 'border-red-500' : ''}`}
              placeholder="you@example.com"
            />
            {errors.email && <p className="text-red-700 dark:text-red-300 text-xs mt-1 font-semibold">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.password ? 'border-red-500' : ''}`}
              placeholder="••••••••"
            />
            {errors.password && <p className="text-red-700 dark:text-red-300 text-xs mt-1 font-semibold">{errors.password}</p>}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`liquid-input w-full px-4 py-2.5 rounded-2xl text-sm ${errors.confirmPassword ? 'border-red-500' : ''}`}
              placeholder="••••••••"
            />
            {errors.confirmPassword && <p className="text-red-700 dark:text-red-300 text-xs mt-1 font-semibold">{errors.confirmPassword}</p>}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="liquid-btn-primary w-full py-2.5 rounded-2xl font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Account
          </button>
        </form>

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
            aria-label="Sign up with Google"
            className="liquid-glass-pill flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-slate-900 dark:text-white"
          >
            <GoogleIcon size={18} />
            <span>Google</span>
          </a>
          <a
            href="/api/v1/auth/oauth/github/url?redirect=true"
            aria-label="Sign up with GitHub"
            className="liquid-glass-pill flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-slate-900 dark:text-white"
          >
            <GitHubIcon size={18} />
            <span>GitHub</span>
          </a>
        </div>

        <p className="text-center mt-6 text-slate-700 dark:text-slate-200 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-slate-950 dark:text-white font-bold underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      </LiquidGlass>
    </div>
  );
}
