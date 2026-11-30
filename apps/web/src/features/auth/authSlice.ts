import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import { AuthResponseDTO, AuthUserDTO } from '@studio/shared-types';
import { readStoredAuthToken, writeStoredAuthToken } from './authStorage';

export type AuthScreenMode = 'login' | 'register';

interface AuthState {
  token: string | null;
  user: AuthUserDTO | null;
  authMode: AuthScreenMode;
}

const initialAuthMode: AuthScreenMode =
  typeof window !== 'undefined' && window.location.pathname === '/register'
    ? 'register'
    : 'login';

const initialState: AuthState = {
  token: readStoredAuthToken(),
  user: null,
  authMode: initialAuthMode,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<AuthResponseDTO>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      writeStoredAuthToken(action.payload.token);
    },
    setAuthUser(state, action: PayloadAction<AuthUserDTO | null>) {
      state.user = action.payload;
    },
    setAuthMode(state, action: PayloadAction<AuthScreenMode>) {
      state.authMode = action.payload;
    },
    clearCredentials(state) {
      state.token = null;
      state.user = null;
      writeStoredAuthToken(null);
    },
  },
});

export const { setCredentials, setAuthUser, setAuthMode, clearCredentials } =
  authSlice.actions;
export const authReducer = authSlice.reducer;
