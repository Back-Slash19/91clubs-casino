import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import UserDashboard from './pages/UserDashboard';
import AdminDashboard from './pages/AdminDashboard';

function RootRouter() {
  const { user, loading } = useAuth();
  const [panel, setPanel] = useState('user'); // 'user' | 'admin'

  useEffect(() => {
    if (user?.role === 'admin') {
      setPanel('admin');
    } else {
      setPanel('user');
    }
  }, [user?.id, user?.role]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090d16] text-amber-400 font-semibold">
        Loading RoyalVegas...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (user.role === 'admin' && panel === 'admin') {
    return <AdminDashboard onSwitchToUser={() => setPanel('user')} />;
  }

  return <UserDashboard onSwitchToAdmin={() => setPanel('admin')} />;
}

export default function App() {
  return (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );
}
