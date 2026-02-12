import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, Check, X, Key, LogOut } from 'lucide-react';

interface Profile {
  id: string;
  username: string;
  is_approved: boolean;
  is_admin: boolean;
  created_at: string;
}

interface AdminDashboardProps {
  onLogout: () => void;
}

export default function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProfiles(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_approved: true })
        .eq('id', userId);

      if (error) throw error;
      await fetchProfiles();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return;
    }

    setError('');

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No active session');
      }

      if (session.user.id === userId) {
        throw new Error('Cannot delete your own account');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-user`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userId }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        console.error('Delete user error:', result);
        throw new Error(result.error || 'Failed to delete user');
      }

      alert('User deleted successfully');
      await fetchProfiles();
    } catch (err: any) {
      console.error('Error deleting user:', err);
      setError(err.message);
    }
  };

  const handleChangePassword = async (userId: string) => {
    if (!newPassword || newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setChangingPassword(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No active session');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/change-user-password`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userId, password: newPassword }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to change password');
      }

      setNewPassword('');
      setSelectedUser(null);
      setError('');
      alert('Password changed successfully');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    onLogout();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
          <div className="bg-gradient-to-r from-amber-900/50 to-slate-800 p-6 border-b border-slate-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-amber-900/50 p-3 rounded-full">
                  <Shield className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-100">Admin Dashboard</h1>
                  <p className="text-slate-400 text-sm">Manage user accounts and permissions</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg transition"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>

          <div className="p-6">
            {error && (
              <div className="bg-red-900/50 border border-red-700 text-red-200 px-4 py-3 rounded-lg text-sm mb-6">
                {error}
              </div>
            )}

            <div className="space-y-4">
              {profiles.map((profile) => (
                <div
                  key={profile.id}
                  className="bg-slate-700/50 border border-slate-600 rounded-xl p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-slate-100">
                          {profile.username}
                        </h3>
                        {profile.is_admin && (
                          <span className="px-2 py-1 bg-amber-900/50 text-amber-400 text-xs font-semibold rounded-full">
                            ADMIN
                          </span>
                        )}
                        {profile.is_approved ? (
                          <span className="px-2 py-1 bg-green-900/50 text-green-400 text-xs font-semibold rounded-full">
                            APPROVED
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-yellow-900/50 text-yellow-400 text-xs font-semibold rounded-full">
                            PENDING
                          </span>
                        )}
                      </div>
                      <p className="text-slate-400 text-sm">
                        Created: {new Date(profile.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {!profile.is_approved && (
                        <button
                          onClick={() => handleApprove(profile.id)}
                          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition"
                          title="Approve user"
                        >
                          <Check className="w-4 h-4" />
                          Approve
                        </button>
                      )}

                      <button
                        onClick={() => setSelectedUser(selectedUser === profile.id ? null : profile.id)}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition"
                        title="Change password"
                      >
                        <Key className="w-4 h-4" />
                        Password
                      </button>

                      <button
                        onClick={() => handleDelete(profile.id)}
                        className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition"
                        title="Delete user"
                      >
                        <X className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {selectedUser === profile.id && (
                    <div className="mt-4 pt-4 border-t border-slate-600">
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password (min 6 characters)"
                          className="flex-1 px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-slate-100 placeholder-slate-500 focus:ring-2 focus:ring-slate-500 outline-none"
                        />
                        <button
                          onClick={() => handleChangePassword(profile.id)}
                          disabled={changingPassword}
                          className="px-6 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition disabled:opacity-50"
                        >
                          {changingPassword ? 'Changing...' : 'Change'}
                        </button>
                        <button
                          onClick={() => {
                            setSelectedUser(null);
                            setNewPassword('');
                          }}
                          className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {profiles.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-slate-400">No users found</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}