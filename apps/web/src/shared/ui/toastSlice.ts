import { PayloadAction, createSlice } from '@reduxjs/toolkit';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  variant: ToastVariant;
}

interface ToastState {
  items: ToastItem[];
}

const initialState: ToastState = {
  items: [],
};

const toastSlice = createSlice({
  name: 'toast',
  initialState,
  reducers: {
    pushToast(
      state,
      action: PayloadAction<{
        title: string;
        message?: string;
        variant?: ToastVariant;
      }>,
    ) {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      state.items = [
        ...state.items.slice(-3),
        {
          id,
          title: action.payload.title,
          message: action.payload.message,
          variant: action.payload.variant ?? 'success',
        },
      ];
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const { pushToast, dismissToast } = toastSlice.actions;
export const toastReducer = toastSlice.reducer;
