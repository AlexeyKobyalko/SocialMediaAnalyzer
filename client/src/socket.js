import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? (import.meta.env.VITE_API_URL || 'http://localhost:3000');

export function createRealtimeSocket(token) {
    const options = {
        autoConnect: false,
        auth: { token }
    };

    return SOCKET_URL ? io(SOCKET_URL, options) : io(options);
}
