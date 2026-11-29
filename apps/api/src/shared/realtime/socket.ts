import { Server as HttpServer } from 'http';
import { createAdapter } from '@socket.io/redis-adapter';
import { Server as SocketIOServer } from 'socket.io';
import {
  SOCKET_EVENTS,
  SocketClientToServerEvents,
  SocketServerToClientEvents,
  getProjectRoom,
} from '@studio/shared-types';
import { getCorsOrigins } from '../../config/env';
import { createRedisClient } from '../../config/redis';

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

  io.on('connection', (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    socket.on(SOCKET_EVENTS.JOIN_PROJECT, (projectId: string) => {
      if (!projectId) return;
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
