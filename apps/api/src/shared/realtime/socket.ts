import { Server as HttpServer } from 'http';
import { createAdapter } from '@socket.io/redis-adapter';
import { Types } from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import {
  SOCKET_EVENTS,
  SocketClientToServerEvents,
  SocketServerToClientEvents,
  getProjectRoom,
} from '@studio/shared-types';
import { getCorsOrigins } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import {
  AUTH_COOKIE_NAME,
  parseCookieHeader,
  verifyAuthToken,
} from '../../features/auth/auth.service';
import { ProjectModel } from '../../features/projects/project.model';

export type TypedSocketServer = SocketIOServer<
  SocketClientToServerEvents,
  SocketServerToClientEvents
>;

let ioInstance: TypedSocketServer | null = null;

export function initSocketServer(httpServer: HttpServer): TypedSocketServer {
  const pubClient = createRedisClient('socket-pub');
  const subClient = pubClient.duplicate();

  subClient.on('error', (err) => {
    console.error('[Redis:socket-sub] Error:', err.message);
  });

  const io: TypedSocketServer = new SocketIOServer(httpServer, {
    cors: {
      origin: getCorsOrigins(),
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
    adapter: createAdapter(pubClient, subClient),
  });

  io.use((socket, next) => {
    const cookies = parseCookieHeader(
      typeof socket.handshake.headers?.cookie === 'string'
        ? socket.handshake.headers.cookie
        : undefined,
    );
    const cookieToken = cookies[AUTH_COOKIE_NAME]?.trim() ?? '';
    const authToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token.trim()
        : '';
    const headerAuth =
      typeof socket.handshake.headers?.authorization === 'string'
        ? socket.handshake.headers.authorization.trim()
        : '';
    const bearerToken = headerAuth.toLowerCase().startsWith('bearer ')
      ? headerAuth.slice(7).trim()
      : '';

    const token = cookieToken || authToken || bearerToken;
    const payload = token ? verifyAuthToken(token) : null;
    if (!payload?.sub || !Types.ObjectId.isValid(payload.sub)) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    socket.data.userId = payload.sub;
    next();
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    socket.on(SOCKET_EVENTS.JOIN_PROJECT, async (projectId: string) => {
      if (!projectId || !Types.ObjectId.isValid(projectId)) return;
      const userId = typeof socket.data.userId === 'string' ? socket.data.userId : null;
      if (!userId || !Types.ObjectId.isValid(userId)) {
        return;
      }

      const ownsProject = await ProjectModel.exists({
        _id: new Types.ObjectId(projectId),
        userId: new Types.ObjectId(userId),
      }).catch(() => null);

      if (!ownsProject) {
        return;
      }

      const room = getProjectRoom(projectId);
      void socket.join(room);
      console.log(`[Socket.io] Client ${socket.id} joined ${room}`);
    });

    socket.on(SOCKET_EVENTS.LEAVE_PROJECT, (projectId: string) => {
      if (!projectId) return;
      const room = getProjectRoom(projectId);
      void socket.leave(room);
      console.log(`[Socket.io] Client ${socket.id} left ${room}`);
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketServer(): TypedSocketServer | null {
  return ioInstance;
}
