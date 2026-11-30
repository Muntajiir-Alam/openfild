import { Emitter } from '@socket.io/redis-emitter';
import {
  AutoPilotFailedPayload,
  AutoPilotProgressPayload,
  AutoPilotReadyForPublishPayload,
  JobFailedPayload,
  JobProgressPayload,
  ProjectThumbnailReadyPayload,
  ProjectUpdatedPayload,
  PublishStatusPayload,
  SOCKET_EVENTS,
  SceneTakeReadyPayload,
  SceneUpdatedPayload,
  SocketServerToClientEvents,
  getProjectRoom,
} from '@studio/shared-types';
import { getSharedRedisClient } from '../../config/redis';

let emitterInstance: Emitter<SocketServerToClientEvents> | null = null;

export function getRealtimeEmitter(): Emitter<SocketServerToClientEvents> {
  if (!emitterInstance) {
    const redisClient = getSharedRedisClient();
    emitterInstance = new Emitter<SocketServerToClientEvents>(redisClient);
  }
  return emitterInstance;
}

export function emitJobProgress(payload: JobProgressPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.JOB_PROGRESS, payload);
}

export function emitJobFailed(payload: JobFailedPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.JOB_FAILED, payload);
}

export function emitSceneUpdated(payload: SceneUpdatedPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.SCENE_UPDATED, payload);
}

export function emitSceneTakeReady(payload: SceneTakeReadyPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.SCENE_TAKE_READY, payload);
}

export function emitProjectUpdated(payload: ProjectUpdatedPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.PROJECT_UPDATED, payload);
}

export function emitProjectThumbnailReady(payload: ProjectThumbnailReadyPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.PROJECT_THUMBNAIL_READY, payload);
}

export function emitPublishStatus(payload: PublishStatusPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.PUBLISH_STATUS, payload);
}

export function emitAutoPilotProgress(payload: AutoPilotProgressPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.AUTOPILOT_PROGRESS, payload);
}

export function emitAutoPilotReadyForPublish(
  payload: AutoPilotReadyForPublishPayload,
): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.AUTOPILOT_READY_FOR_PUBLISH, payload);
}

export function emitAutoPilotFailed(payload: AutoPilotFailedPayload): void {
  const room = getProjectRoom(payload.projectId);
  getRealtimeEmitter().to(room).emit(SOCKET_EVENTS.AUTOPILOT_FAILED, payload);
}
