'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isAdmin: false,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  /** The person the admin answer belongs to, so repeated sign-in events for the same person (tab focus, token refresh) do not flash the loading state. */
  const checkedFor = useRef<string | null>(null);

  async function checkAdminStatus(currentUser: User | null) {
    if (!currentUser) {
      setIsAdmin(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (error) {
        console.warn('Error fetching admin status:', error.message);
        setIsAdmin(false);
      } else {
        setIsAdmin(Boolean(data?.is_admin));
      }
    } catch (err) {
      console.warn('Admin status check exception:', err);
      setIsAdmin(false);
    }
  }

  async function refreshProfile() {
    if (user) {
      await checkAdminStatus(user);
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        checkedFor.current = initialSession.user.id;
        void checkAdminStatus(initialSession.user).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        // Stay "loading" until the admin check is done, so a signed-in admin never sees "Admin Access Only" for a moment.
        if (checkedFor.current !== newSession.user.id) setLoading(true);
        checkedFor.current = newSession.user.id;
        void checkAdminStatus(newSession.user).finally(() => setLoading(false));
      } else {
        checkedFor.current = null;
        setIsAdmin(false);
        setLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setIsAdmin(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAdmin,
        loading,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

