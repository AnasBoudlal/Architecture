import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { profileApi, Profile } from '../api/profileApi';
import {
  authApi,
  TwoFactorSetupResponse,
  passkeyApi,
  PasskeyCredentialDTO,
  validatePassword,
  useAuth,
} from '@/features/auth';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from 'sonner';
import { Loader2, Trash2, KeyRound, Plus, ShieldCheck, Smartphone, Copy } from 'lucide-react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export function ProfileSettings() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'password' | 'security' | 'danger'>('profile');
  const [isDeleting, setIsDeleting] = useState(false);

  // Passkeys state
  const [passkeys, setPasskeys] = useState<PasskeyCredentialDTO[]>([]);
  const [isPasskeysLoading, setIsPasskeysLoading] = useState(false);
  const [newPasskeyName, setNewPasskeyName] = useState('');
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false);

  // 2FA / TOTP state
  const [twoFaSetup, setTwoFaSetup] = useState<TwoFactorSetupResponse | null>(null);
  const [twoFaEnableCode, setTwoFaEnableCode] = useState('');
  const [twoFaDisablePassword, setTwoFaDisablePassword] = useState('');
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');
  const [isTwoFaLoading, setIsTwoFaLoading] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await profileApi.getProfile();
        setProfile(data);
        setName(data.name);
        setEmail(data.email);
      } catch (error: unknown) {
        toast.error(apiErrorMessage(error, 'Failed to load profile'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  useEffect(() => {
    if (activeTab === 'security') {
      loadPasskeys();
    }
  }, [activeTab]);

  const loadPasskeys = async () => {
    setIsPasskeysLoading(true);
    try {
      const data = await passkeyApi.listCredentials();
      setPasskeys(data);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to load passkeys'));
    } finally {
      setIsPasskeysLoading(false);
    }
  };

  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegisteringPasskey(true);
    try {
      const newCred = await passkeyApi.registerPasskey(newPasskeyName.trim() || undefined);
      toast.success('Passkey registered successfully!');
      setNewPasskeyName('');
      setPasskeys((prev) => [newCred, ...prev]);
    } catch (error: any) {
      if (error?.name === 'NotAllowedError') {
        return;
      }
      toast.error(apiErrorMessage(error, 'Failed to register passkey'));
    } finally {
      setIsRegisteringPasskey(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    try {
      await passkeyApi.deleteCredential(id);
      setPasskeys((prev) => prev.filter((p) => p.id !== id));
      toast.success('Passkey removed');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to remove passkey'));
    }
  };

  const handleSetup2Fa = async () => {
    setIsTwoFaLoading(true);
    try {
      const data = await authApi.setup2Fa();
      setTwoFaSetup(data);
      toast.info('Add the secret to your authenticator app and enter the 6-digit code below');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to initialize 2FA'));
    } finally {
      setIsTwoFaLoading(false);
    }
  };

  const handleEnable2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTwoFaLoading(true);
    try {
      await authApi.enable2Fa(twoFaEnableCode.trim());
      toast.success('Two-factor authentication enabled! Keep your recovery codes safe.');
      setTwoFaEnableCode('');
      setTwoFaSetup(null);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to enable 2FA'));
    } finally {
      setIsTwoFaLoading(false);
    }
  };

  const handleDisable2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTwoFaLoading(true);
    try {
      await authApi.disable2Fa(twoFaDisablePassword, twoFaDisableCode.trim());
      toast.success('Two-factor authentication disabled');
      setTwoFaDisablePassword('');
      setTwoFaDisableCode('');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to disable 2FA'));
    } finally {
      setIsTwoFaLoading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updated = await profileApi.updateProfile({ name, email });
      setProfile(updated);
      if (user) {
        setUser({ ...user, name: updated.name, email: updated.email });
      }
      toast.success('Saved');
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, 'Failed to save'));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    const pwError = validatePassword(newPassword);
    if (pwError) {
      toast.error(pwError);
      return;
    }

    setIsSaving(true);
    try {
      await profileApi.changePassword(currentPassword, newPassword);
      toast.success('Password changed');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, 'Failed to change password'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <LiquidGlass variant="panel" radius={28} depth={1.35} blur={3.8} className="w-full max-w-lg mx-auto p-6 sm:p-8 rounded-[28px]">
      <h1 className="text-xl font-bold text-slate-950 dark:text-white mb-6">Settings</h1>

      <div className="flex gap-1.5 mb-6 p-1.5 rounded-2xl bg-slate-900/5 dark:bg-white/10 border border-white/60 dark:border-white/15">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'profile'
              ? 'liquid-glass-pill text-slate-950 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          Profile
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('password')}
          className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'password'
              ? 'liquid-glass-pill text-slate-950 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'security'
              ? 'liquid-glass-pill text-slate-950 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          Security
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('danger')}
          className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'danger'
              ? 'liquid-glass-pill text-red-700 dark:text-red-300'
              : 'text-red-600 dark:text-red-400 hover:text-red-800'
          }`}
        >
          Danger
        </button>
      </div>

      {activeTab === 'profile' && (
        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Full Name
            </label>
            <input
              id="profile-name"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="liquid-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Email
            </label>
            <input
              id="profile-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="liquid-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              required
            />
          </div>

          <div className="pt-2 space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Account ID</p>
            <p className="text-sm text-slate-500 font-mono truncate">{profile?.id || 'Loading...'}</p>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 text-sm font-medium bg-slate-950 text-white rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {activeTab === 'password' && (
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Current Password
            </label>
            <input
              id="current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="liquid-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              New Password
            </label>
            <input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="liquid-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              required
              minLength={8}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Confirm Password
            </label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="liquid-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              required
              minLength={8}
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 text-sm font-medium bg-slate-950 text-white rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Two-Factor Authentication (TOTP) */}
          <div className="liquid-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Two-Factor Authentication (2FA / TOTP)</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Protect your account with an authenticator app (Google Authenticator, 1Password, Authy) and single-use 80-bit recovery codes.
            </p>

            {!twoFaSetup ? (
              <button
                type="button"
                onClick={handleSetup2Fa}
                disabled={isTwoFaLoading}
                className="w-full py-2 px-3 text-xs font-medium bg-slate-950 text-white rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isTwoFaLoading ? 'Setting up...' : 'Configure 2FA Authenticator'}
              </button>
            ) : (
              <form onSubmit={handleEnable2Fa} className="space-y-3 pt-2 border-t border-slate-200/70">
                <div className="p-3 rounded-xl bg-white/75 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">Manual Secret Key</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(twoFaSetup.secret);
                        toast.info('2FA secret copied');
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                  <p className="font-mono text-xs break-all text-slate-900">{twoFaSetup.secret}</p>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 space-y-1.5">
                  <p className="text-[11px] font-semibold text-amber-900 uppercase">Save Recovery Codes</p>
                  <div className="grid grid-cols-2 gap-1 font-mono text-[10px] text-amber-950">
                    {twoFaSetup.recoveryCodes.map((code) => (
                      <span key={code} className="bg-white/80 px-1.5 py-0.5 rounded">
                        {code}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="twofa-enable-code" className="block text-xs font-medium text-slate-700">
                    Enter 6-Digit Code to Activate
                  </label>
                  <input
                    id="twofa-enable-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={twoFaEnableCode}
                    onChange={(e) => setTwoFaEnableCode(e.target.value)}
                    placeholder="123456"
                    className="liquid-input w-full px-3 py-2 rounded-xl text-sm font-mono"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isTwoFaLoading}
                  className="w-full py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 cursor-pointer"
                >
                  Enable 2FA
                </button>
              </form>
            )}

            <details className="pt-1 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium hover:text-slate-900">
                Disable existing 2FA
              </summary>
              <form onSubmit={handleDisable2Fa} className="mt-3 space-y-2.5">
                <div>
                  <label htmlFor="twofa-disable-password" className="block text-[11px] font-medium text-slate-600 mb-1">
                    Current Password
                  </label>
                  <input
                    id="twofa-disable-password"
                    type="password"
                    autoComplete="current-password"
                    value={twoFaDisablePassword}
                    onChange={(e) => setTwoFaDisablePassword(e.target.value)}
                    className="liquid-input w-full px-3 py-2 rounded-xl text-xs"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="twofa-disable-code" className="block text-[11px] font-medium text-slate-600 mb-1">
                    6-Digit TOTP or Recovery Code
                  </label>
                  <input
                    id="twofa-disable-code"
                    type="text"
                    inputMode="numeric"
                    value={twoFaDisableCode}
                    onChange={(e) => setTwoFaDisableCode(e.target.value)}
                    className="liquid-input w-full px-3 py-2 rounded-xl text-xs font-mono"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isTwoFaLoading}
                  className="w-full py-2 text-xs font-medium bg-red-600 text-white rounded-xl hover:bg-red-700 cursor-pointer"
                >
                  Disable 2FA
                </button>
              </form>
            </details>
          </div>

          {/* FIDO2 Passkeys */}
          <div className="liquid-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-sm font-semibold text-slate-900">FIDO2 Passkeys</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Passkeys let you sign in securely using Touch ID, Face ID, or a hardware security key (YubiKey).
            </p>

            <form onSubmit={handleRegisterPasskey} className="space-y-3 pt-1">
              <label htmlFor="passkey-device-name" className="sr-only">
                Passkey Device Name
              </label>
              <input
                id="passkey-device-name"
                type="text"
                placeholder="Device Name (e.g. MacBook Pro, iPhone)"
                value={newPasskeyName}
                onChange={(e) => setNewPasskeyName(e.target.value)}
                className="liquid-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
              <button
                type="submit"
                disabled={isRegisteringPasskey}
                className="w-full py-2 px-3 text-xs font-medium bg-slate-950 text-white rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isRegisteringPasskey ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Register New Passkey
              </button>
            </form>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Your Registered Devices
            </h3>

            {isPasskeysLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : passkeys.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-300/80 rounded-xl">
                No passkeys registered yet. Add one above for instant, passwordless sign-in.
              </p>
            ) : (
              <div className="space-y-2">
                {passkeys.map((p) => (
                  <div
                    key={p.id}
                    className="liquid-glass flex items-center justify-between p-3 rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="w-4 h-4 text-slate-600" />
                      <div>
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-[10px] text-slate-500">
                          Added {new Date(p.createdAt).toLocaleDateString()}
                          {p.lastUsedAt && ` · Last used ${new Date(p.lastUsedAt).toLocaleDateString()}`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePasskey(p.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                      aria-label={`Remove passkey ${p.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'danger' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-red-200/80 bg-red-50/75 backdrop-blur-md p-6">
            <div className="flex items-center gap-3 mb-4">
              <Trash2 className="w-5 h-5 text-red-600" />
              <h2 className="text-lg font-semibold text-red-600">Delete Account</h2>
            </div>
            <p className="text-sm text-red-700 mb-4">
              This will permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={isDeleting}
                  className="w-full py-2.5 text-sm font-medium bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isDeleting ? 'Deleting...' : 'Delete my account'}
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete your account. You will be logged out and will not be able to recover your data.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      setIsDeleting(true);
                      try {
                        await profileApi.deleteAccount();
                        await logout();
                        navigate('/login', { replace: true });
                      } catch (error: unknown) {
                        toast.error(apiErrorMessage(error, 'Failed to delete account'));
                        setIsDeleting(false);
                      }
                    }}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      )}
    </LiquidGlass>
  );
}
