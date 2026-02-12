import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Shield } from 'lucide-react';

interface AdminLoginProps {
  onBack: () => void;
  onAdminLoginSuccess: () => void;
}

export default function AdminLogin({ onBack, onAdminLoginSuccess }: AdminLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('email, is_approved, is_admin')
        .ilike('username', username)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        throw new Error('Username not found');
      }

      if (!profile.is_admin) {
        throw new Error('Access denied: Admin privileges required');
      }

      if (!profile.is_approved) {
        throw new Error('Your account is pending approval');
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: profile.email,
        password,
        options: {
          persistSession: rememberMe,
        },
      });

      if (authError) throw authError;

      onAdminLoginSuccess();

    } catch (err: any) {
      setError(err.message || 'Failed to login');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="bg-slate-800 rounded-2xl shadow-2xl p-8 w-full max-w-md border border-amber-700/50">
        <div className="flex items-center justify-center mb-8">
          <div className="bg-amber-900/50 p-4 rounded-full">
            <Shield className="w-8 h-8 text-amber-400" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center mb-2 text-slate-100">Admin Access</h1>
        <p className="text-center text-slate-400 mb-8">Sign in with admin credentials</p>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">
              Admin Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none transition text-slate-100 placeholder-slate-500"
              placeholder="Enter admin username"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none transition text-slate-100 placeholder-slate-500"
              placeholder="Enter password"
              required
            />
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="rememberMeAdmin"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 bg-slate-700 border-slate-600 rounded focus:ring-2 focus:ring-amber-500 text-amber-600"
            />
            <label htmlFor="rememberMeAdmin" className="ml-2 text-sm text-slate-300 cursor-pointer">
              Remember me
            </label>
          </div>

          {error && (
            <div className="bg-red-900/50 border border-red-700 text-red-200 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in...' : 'Sign In as Admin'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-700">
          <button
            onClick={onBack}
            className="w-full text-slate-300 hover:text-slate-100 text-sm transition"
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}