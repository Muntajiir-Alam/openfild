import { Socket, io } from 'socket.io-client';
import {
  SocketClientToServerEvents,
  SocketServerToClientEvents,
} from '@studio/shared-types';
import { readStoredAuthToken } from '@/features/auth/authStorage';

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL as string | undefined) || undefined;

let socketInstance: Socket<SocketServerToClientEvents, SocketClientToServerEvents> | null =
  null;

export function getSocketClient(): Socket<
  SocketServerToClientEvents,
  SocketClientToServerEvents
> {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL ?? window.location.origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: (cb) => {
        cb({ token: readStoredAuthToken() ?? '' });
      },
    });
  }
  return socketInstance;
}

export function resetSocketClient(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
