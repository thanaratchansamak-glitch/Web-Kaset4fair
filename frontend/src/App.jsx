import React, { useState, useEffect } from 'react';
import Home from './screens/Home';
import Admin from './screens/Admin';

export default function App() {
  const [isAdminPath, setIsAdminPath] = useState(() => {
    const path = window.location.pathname.toLowerCase();
    return path.endsWith('/admin') || path.endsWith('/admin/');
  });

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      setIsAdminPath(path.endsWith('/admin') || path.endsWith('/admin/'));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (isAdminPath) {
    return <Admin />;
  }

  return <Home />;
}
