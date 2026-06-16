import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/types';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
      }

      if (!data) {
        // Create profile from auth metadata if missing
        try {
          const { data: userData } = await supabase.auth.getUser();
          const authUser = userData?.user;
          const email = (authUser as any)?.email ?? '';
          const metadata = (authUser as any)?.user_metadata ?? (authUser as any)?.raw_user_meta_data ?? {};
          const preferredUsername = metadata?.username || (email ? email.split('@')[0] : undefined) || `user_${userId.substring(0, 8)}`;
          const preferredFullName = metadata?.full_name || metadata?.name || null;

          const insertPayload = {
            id: userId,
            username: preferredUsername,
            full_name: preferredFullName,
            avatar_url: null,
            followers_count: 0,
            following_count: 0,
            posts_count: 0,
            is_private: false,
          } as any;

          const { error: insertError } = await supabase.from('profiles').insert([insertPayload]);
          if (insertError) {
            console.error('Error creating profile for user:', insertError);
            setProfile(null);
            return;
          }

          setProfile(insertPayload);
        } catch (err) {
          console.error('Error creating profile from auth metadata:', err);
          setProfile(null);
        }
      } else {
        setProfile(data as Profile);
      }
    } catch (error) {
      console.error('Error fetching/creating profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, username: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp(
      { email, password },
      { data: { full_name: fullName, name: fullName, display_name: fullName, username } }
    );
    if (error) throw error;

    if (data.user) {
      // By default keep avatar empty so UI shows the anonymous fallback icon
      const { error: profileError } = await supabase.from('profiles').insert([
        {
          id: data.user.id,
          username,
          full_name: fullName,
          avatar_url: null,
          followers_count: 0,
          following_count: 0,
          posts_count: 0,
          is_private: false,
        },
      ]);
      if (profileError) {
        console.error('Error creating profile:', profileError);
        throw profileError;
      }
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) throw new Error('No user logged in');

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);

    if (error) throw error;
    // Also update auth user metadata so Supabase Auth 'Display name' stays in sync
    try {
      const meta: Record<string, unknown> = {};
      if (updates.full_name) {
        meta.full_name = updates.full_name;
        meta.name = updates.full_name;
        meta.display_name = updates.full_name;
      }
      if (updates.username) {
        meta.username = updates.username;
      }

      if (Object.keys(meta).length > 0) {
        await supabase.auth.updateUser({ data: meta });
      }
    } catch (err) {
      console.error('Error updating auth user metadata:', err);
    }

    await fetchProfile(user.id);
  };

  const value = {
    user,
    session,
    profile,
    loading,
    signIn,
    signUp,
    signOut,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
