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
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f7f8ff] gap-3">
        <img src="https://91appte.com/logo.png" alt="91CLUB" className="h-9 object-contain" />
        <div className="w-6 h-6 border-2 border-[#f95959]/30 border-t-[#f95959] rounded-full animate-spin" />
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
