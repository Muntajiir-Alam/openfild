import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import { authReducer } from '@/features/auth/authSlice';
import { jobsReducer } from '@/features/jobs/jobsSlice';
import { projectsReducer } from '@/features/projects/projectsSlice';
import { timelineReducer } from '@/features/timeline/timelineSlice';
import { studioApi } from '@/shared/api/studioApi';
import { toastReducer } from '@/shared/ui/toastSlice';

export const store = configureStore({
  reducer: {
    [studioApi.reducerPath]: studioApi.reducer,
    auth: authReducer,
    projects: projectsReducer,
    jobs: jobsReducer,
    timeline: timelineReducer,
    toast: toastReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(studioApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
