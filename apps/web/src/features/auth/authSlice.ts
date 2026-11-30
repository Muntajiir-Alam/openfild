import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import { AuthResponseDTO, AuthUserDTO } from '@studio/shared-types';
import { clearLegacyAuthToken } from './authStorage';

export type AuthScreenMode = 'login' | 'register';
export type AuthSessionStatus = 'checking' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: AuthUserDTO | null;
  authMode: AuthScreenMode;
  sessionStatus: AuthSessionStatus;
}

const initialAuthMode: AuthScreenMode =
  typeof window !== 'undefined' && window.location.pathname === '/register'
    ? 'register'
    : 'login';

clearLegacyAuthToken();

const initialState: AuthState = {
  user: null,
  authMode: initialAuthMode,
  sessionStatus: 'checking',
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<AuthResponseDTO>) {
      state.user = action.payload.user;
      state.sessionStatus = 'authenticated';
      clearLegacyAuthToken();
    },
    setAuthUser(state, action: PayloadAction<AuthUserDTO | null>) {
      state.user = action.payload;
      state.sessionStatus = action.payload ? 'authenticated' : 'unauthenticated';
    },
    setAuthMode(state, action: PayloadAction<AuthScreenMode>) {
      state.authMode = action.payload;
    },
    clearCredentials(state) {
      state.user = null;
      state.sessionStatus = 'unauthenticated';
      clearLegacyAuthToken();
    },
  },
});

export const { setCredentials, setAuthUser, setAuthMode, clearCredentials } =
  authSlice.actions;
export const authReducer = authSlice.reducer;
