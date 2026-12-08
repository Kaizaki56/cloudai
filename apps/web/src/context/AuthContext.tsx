import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { UserProfile, DEFAULT_STORAGE_QUOTA } from '@cloudmind/shared';

async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(userRef);
    if (snapshot.exists()) {
      return snapshot.data() as UserProfile;
    }

    const profile: UserProfile = {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'CloudMind User',
      email: (user.email || '').toLowerCase().trim(),
      photoURL: user.photoURL,
      createdAt: Date.now(),
      storageUsed: 0,
      storageQuota: DEFAULT_STORAGE_QUOTA,
      role: 'user',
    };
    transaction.set(userRef, profile);
    return profile;
  });
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Fallback demo user if Firebase config is not yet supplied by user
  useEffect(() => {
    if (!isFirebaseConfigured) {
      const demoProfile: UserProfile = {
        uid: 'demo-user-123',
        displayName: 'Demo Pioneer',
        email: 'demo@cloudmind.ai',
        photoURL: null,
        createdAt: Date.now() - 86400000 * 30,
        storageUsed: 1024 * 1024 * 340, // 340 MB
        storageQuota: DEFAULT_STORAGE_QUOTA,
        role: 'user',
      };
      setUserProfile(demoProfile);
      setLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | undefined;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribeProfile?.();
      unsubscribeProfile = undefined;
      setCurrentUser(user);
      if (user) {
        setLoading(true);
        const userRef = doc(db, 'users', user.uid);
        unsubscribeProfile = onSnapshot(userRef, (snapshot) => {
          if (snapshot.exists()) {
            setUserProfile(snapshot.data() as UserProfile);
            setLoading(false);
          } else {
            void ensureUserProfile(user)
              .then((profile) => {
                setUserProfile(profile);
                setLoading(false);
              })
              .catch((error: unknown) => {
                console.error('Failed to initialize user profile:', error);
                setUserProfile(null);
                setLoading(false);
              });
          }
        }, (error) => {
          console.error('Failed to read user profile:', error);
          setUserProfile(null);
          setLoading(false);
        });
      } else {
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribe();
    };
  }, []);

  const login = async (email: string, pass: string) => {
    if (!isFirebaseConfigured) {
      setUserProfile((prev) => prev || {
        uid: 'demo-user-123',
        displayName: 'Demo Pioneer',
        email,
        createdAt: Date.now(),
        storageUsed: 1024 * 1024 * 340,
        storageQuota: DEFAULT_STORAGE_QUOTA,
        role: 'user',
      });
      return;
    }
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const register = async (email: string, pass: string, name: string) => {
    if (!isFirebaseConfigured) {
      setUserProfile({
        uid: 'demo-user-123',
        displayName: name,
        email,
        createdAt: Date.now(),
        storageUsed: 0,
        storageQuota: DEFAULT_STORAGE_QUOTA,
        role: 'user',
      });
      return;
    }
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(cred.user, { displayName: name });
    await ensureUserProfile(cred.user);
  };

  const logout = async () => {
    if (isFirebaseConfigured) {
      await signOut(auth);
    }
    setCurrentUser(null);
    setUserProfile(null);
  };

  const resetPassword = async (email: string) => {
    if (!isFirebaseConfigured) {
      throw new Error('Password reset requires a configured Firebase project.');
    }
    await sendPasswordResetEmail(auth, email);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        loading,
        isConfigured: isFirebaseConfigured,
        login,
        register,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
