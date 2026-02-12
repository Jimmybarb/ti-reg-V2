import { useState, useEffect } from 'react';
import { Timer } from './components/Timer';
import { WeekView } from './components/WeekView';
import { History } from './components/History';
import Login from './components/Login';
import Signup from './components/Signup';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import { Logo } from './components/Logo';
import { supabase } from './lib/supabase';
import { LogOut } from 'lucide-react';
import type { User } from '@supabase/supabase-js';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authView, setAuthView] = useState<'login' | 'signup' | 'admin'>('login');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [activeTab, setActiveTab] = useState<'timers' | 'week' | 'history'>('timers');
  const [autoStartOvertime, setAutoStartOvertime] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        checkUserProfile(session.user);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        checkUserProfile(session.user);
      } else {
        setUser(null);
        setIsAdmin(false);
        setIsAdminMode(false);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkUserProfile = async (authUser: User) => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profile) {
        setUser(authUser);
        setIsAdmin(profile.is_admin);
      }
    } catch (error) {
      console.error('Error checking profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTimerUpdate = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  const handleAutoSwitchToOvertime = () => {
    setAutoStartOvertime(true);
    setTimeout(() => setAutoStartOvertime(false), 100);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const hasEnvVars = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!hasEnvVars) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-red-900/20 border border-red-500 rounded-lg p-6 max-w-lg">
          <h2 className="text-red-400 text-xl font-bold mb-3">Configuration Error</h2>
          <p className="text-red-300 mb-4">
            Environment variables are not set. Please add these to your Netlify site:
          </p>
          <ul className="list-disc list-inside text-red-300 space-y-2 mb-4">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_ANON_KEY</li>
          </ul>
          <p className="text-red-300 text-sm">
            Go to Netlify → Site settings → Environment variables → Add variables, then redeploy.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  if (!user) {
    if (authView === 'signup') {
      return <Signup onSwitchToLogin={() => setAuthView('login')} />;
    }

    if (authView === 'admin') {
      return <AdminLogin
        onBack={() => setAuthView('login')}
        onAdminLoginSuccess={() => setIsAdminMode(true)}
      />;
    }

    return (
      <Login
        onSwitchToSignup={() => setAuthView('signup')}
        onAdminLogin={() => setAuthView('admin')}
      />
    );
  }

  if (isAdminMode && isAdmin) {
    return <AdminDashboard onLogout={() => setIsAdminMode(false)} />;
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="bg-black rounded-lg p-6 mb-6 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Logo className="w-10 h-10" />
              <div>
                <h1 className="text-2xl font-bold text-yellow-400">Time Registration</h1>
                <p className="text-yellow-400 text-sm">Track your work hours</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-6 bg-gray-800 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('timers')}
            className={`flex-1 py-2 px-4 rounded-md font-semibold transition-all ${
              activeTab === 'timers'
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Day
          </button>
          <button
            onClick={() => setActiveTab('week')}
            className={`flex-1 py-2 px-4 rounded-md font-semibold transition-all ${
              activeTab === 'week'
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-2 px-4 rounded-md font-semibold transition-all ${
              activeTab === 'history'
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            History
          </button>
        </div>

        {activeTab === 'timers' && (
          <div className="space-y-4">
            <div className="bg-gray-800 rounded-lg p-4 mb-2">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-white">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </h2>
              </div>
            </div>
            <Timer
              timeType="norm"
              label="Norm Time"
              color="#10b981"
              onUpdate={handleTimerUpdate}
              onAutoSwitchToOvertime={handleAutoSwitchToOvertime}
            />
            <Timer
              timeType="drive"
              label="Drive Time"
              color="#3b82f6"
              onUpdate={handleTimerUpdate}
            />
            <Timer
              timeType="overtime"
              label="Overtime"
              color="#f97316"
              onUpdate={handleTimerUpdate}
              autoStart={autoStartOvertime}
            />
          </div>
        )}

        {activeTab === 'week' && (
          <WeekView refreshTrigger={refreshTrigger} />
        )}

        {activeTab === 'history' && (
          <History refreshTrigger={refreshTrigger} />
        )}
      </div>
    </div>
  );
}

export default App;
