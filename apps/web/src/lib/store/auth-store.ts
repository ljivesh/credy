import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Which screen the auth popup shows. */
export type AuthMode = 'initiator' | 'signin' | 'signup';
/** 'auth' keeps the popup open, 'complete' closes it. */
export type AuthStage = 'auth' | 'complete';

interface AuthState {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  currentStage: AuthStage;
  setCurrentStage: (stage: AuthStage) => void;
  email: string | null;
  setEmail: (email: string | null) => void;
  firstName: string | null;
  setFirstName: (firstName: string | null) => void;
  lastName: string | null;
  setLastName: (lastName: string | null) => void;
  userLoginMethod: string | null;
  setUserLoginMethod: (loginMethod: string | null) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      mode: 'initiator',
      setMode: (mode) => set({ mode }),
      currentStage: 'auth',
      setCurrentStage: (stage) => set({ currentStage: stage }),
      email: null,
      setEmail: (email) => set({ email }),
      firstName: null,
      setFirstName: (firstName) => set({ firstName }),
      lastName: null,
      setLastName: (lastName) => set({ lastName }),
      userLoginMethod: null,
      setUserLoginMethod: (loginMethod) =>
        set({ userLoginMethod: loginMethod }),
      reset: () =>
        set({
          mode: 'initiator',
          currentStage: 'auth',
          email: null,
          firstName: null,
          lastName: null,
          userLoginMethod: null,
        }),
    }),
    {
      name: 'auth-storage',
      skipHydration: true, // Prevent automatic hydration to avoid SSR mismatches
      partialize: (state) => ({
        email: state.email,
      }),
    }
  )
);
