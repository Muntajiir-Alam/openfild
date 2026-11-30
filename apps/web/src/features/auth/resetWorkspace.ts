import { AppDispatch } from '@/app/store';
import { clearProjectJobFeed } from '@/features/jobs/jobsSlice';
import { resetProjectsUI } from '@/features/projects/projectsSlice';
import { resetTimelineState } from '@/features/timeline/timelineSlice';
import { studioApi } from '@/shared/api/studioApi';
import { resetSocketClient } from '@/shared/realtime/socketClient';

export function resetWorkspaceSession(dispatch: AppDispatch): void {
  dispatch(resetProjectsUI());
  dispatch(clearProjectJobFeed());
  dispatch(resetTimelineState());
  dispatch(studioApi.util.resetApiState());
  resetSocketClient();
}
