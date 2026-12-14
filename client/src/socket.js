import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? (import.meta.env.VITE_API_URL || 'http://localhost:3000');

export function createRealtimeSocket(token = null) {
    const options = {
        autoConnect: false
    };

    if (token) {
        options.auth = { token };
    }

    return SOCKET_URL ? io(SOCKET_URL, options) : io(options);
}
