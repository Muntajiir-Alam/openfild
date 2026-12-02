import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import { JobDTO, JobFailedPayload, JobProgressPayload } from '@studio/shared-types';

interface JobsState {
  liveProgressByJobId: Record<string, JobProgressPayload>;
  eventLog: JobProgressPayload[];
}

const initialState: JobsState = {
  liveProgressByJobId: {},
  eventLog: [],
};

const jobsSlice = createSlice({
  name: 'jobs',
  initialState,
  reducers: {
    hydrateJobsFromSnapshot(state, action: PayloadAction<JobDTO[]>) {
      for (const job of action.payload) {
        if (!state.liveProgressByJobId[job.id]) {
          state.liveProgressByJobId[job.id] = {
            jobId: job.id,
            queueJobId: job.queueJobId,
            projectId: job.projectId,
            sceneId: job.sceneId,
            jobType: job.jobType,
            status: job.status,
            progress: job.progress,
            errorLog: job.errorLog,
            timestamp: job.updatedAt,
          };
        }
      }
    },
    receiveJobProgress(state, action: PayloadAction<JobProgressPayload>) {
      const payload = action.payload;
      state.liveProgressByJobId[payload.jobId] = payload;
      state.eventLog = [payload, ...state.eventLog].slice(0, 40);
    },
    receiveJobFailed(state, action: PayloadAction<JobFailedPayload>) {
      const payload = action.payload;
      const failedEntry: JobProgressPayload = {
        jobId: payload.jobId,
        queueJobId: payload.queueJobId,
        projectId: payload.projectId,
        sceneId: payload.sceneId,
        jobType: payload.jobType,
        status: 'FAILED',
        progress: 0,
        message: payload.errorLog,
        errorLog: payload.errorLog,
        timestamp: payload.timestamp,
      };
      state.liveProgressByJobId[payload.jobId] = failedEntry;
      state.eventLog = [failedEntry, ...state.eventLog].slice(0, 40);
    },
    clearProjectJobFeed(state) {
      state.liveProgressByJobId = {};
      state.eventLog = [];
    },
    removeJobFromFeed(state, action: PayloadAction<string>) {
      delete state.liveProgressByJobId[action.payload];
    },
  },
});

export const {
  hydrateJobsFromSnapshot,
  receiveJobProgress,
  receiveJobFailed,
  clearProjectJobFeed,
  removeJobFromFeed,
} = jobsSlice.actions;
export const jobsReducer = jobsSlice.reducer;
