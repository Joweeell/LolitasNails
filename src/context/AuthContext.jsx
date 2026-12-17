import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/firebase.js';
import { fetchCustomerProfile } from '../services/customerAuth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let active = true;
    let profileRequest = 0;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      const requestId = ++profileRequest;
      setUser(currentUser);
      setProfile(null);
      setProfileError('');
      setProfileLoading(Boolean(currentUser));
      setAuthLoading(false);

      if (!currentUser) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      try {
        const customerProfile = await fetchCustomerProfile(currentUser.uid);
        if (active && requestId === profileRequest) setProfile(customerProfile);
      } catch (error) {
        console.error('No se pudo cargar el perfil del cliente:', error);
        if (active && requestId === profileRequest) setProfileError('No se pudo cargar el perfil desde Firebase.');
      } finally {
        if (active && requestId === profileRequest) setProfileLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo(() => ({
    user,
    profile,
    authLoading,
    profileLoading,
    profileError,
    setProfile,
  }), [user, profile, authLoading, profileLoading, profileError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
