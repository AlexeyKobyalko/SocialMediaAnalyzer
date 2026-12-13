const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const ROOM_AUTHENTICATED = 'authenticated';
const ROOM_ADMINS = 'admins';

let ioInstance = null;

const onlineUsers = new Map();
const activePostEdits = new Map();
const activeCommentEdits = new Map();

function getOnlineUsersList() {
    return Array.from(onlineUsers.values())
        .map((entry) => ({
            id: entry.id,
            email: entry.email,
            role: entry.role,
            sessionsCount: entry.sockets.size,
            connectedAt: entry.connectedAt
        }))
        .sort((a, b) => a.email.localeCompare(b.email));
}

function serializeLocks(lockMap) {
    const result = {};
    for (const [key, lock] of lockMap.entries()) {
        result[key] = {
            postId: lock.postId,
            commentId: lock.commentId || null,
            adminId: lock.adminId,
            adminEmail: lock.adminEmail,
            isTyping: lock.isTyping,
            updatedAt: lock.updatedAt
        };
    }
    return result;
}

function getEditSnapshot() {
    return {
        posts: serializeLocks(activePostEdits),
        comments: serializeLocks(activeCommentEdits)
    };
}

function broadcastEditState() {
    if (!ioInstance) return;
    ioInstance.to(ROOM_AUTHENTICATED).emit('edit:state', getEditSnapshot());
}

function startLock(lockMap, key, meta, socket) {
    const existing = lockMap.get(key);
    if (existing && existing.adminId !== socket.user.id) {
        socket.emit('edit:rejected', {
            entityType: meta.commentId ? 'comment' : 'post',
            postId: meta.postId,
            commentId: meta.commentId || null,
            lockedBy: existing.adminEmail
        });
        return;
    }

    lockMap.set(key, {
        ...meta,
        adminId: socket.user.id,
        adminEmail: socket.user.email,
        socketId: socket.id,
        isTyping: false,
        updatedAt: new Date().toISOString()
    });
    broadcastEditState();
}

function updateLockTyping(lockMap, key, isTyping, socket) {
    const existing = lockMap.get(key);
    if (!existing || existing.adminId !== socket.user.id) {
        return;
    }

    const nextTyping = Boolean(isTyping);
    if (existing.isTyping === nextTyping) {
        return;
    }

    existing.isTyping = nextTyping;
    existing.updatedAt = new Date().toISOString();
    broadcastEditState();
}

function stopLock(lockMap, key, socket) {
    const existing = lockMap.get(key);
    if (!existing || existing.adminId !== socket.user.id) {
        return;
    }

    lockMap.delete(key);
    broadcastEditState();
}

function releaseLocksBySocket(socketId) {
    let changed = false;

    for (const [key, lock] of activePostEdits.entries()) {
        if (lock.socketId === socketId) {
            activePostEdits.delete(key);
            changed = true;
        }
    }

    for (const [key, lock] of activeCommentEdits.entries()) {
        if (lock.socketId === socketId) {
            activeCommentEdits.delete(key);
            changed = true;
        }
    }

    if (changed) {
        broadcastEditState();
    }
}

function releasePostLocks(postId, removeComments = false) {
    let changed = activePostEdits.delete(String(postId));

    if (removeComments) {
        const prefix = `${postId}:`;
        for (const key of activeCommentEdits.keys()) {
            if (key.startsWith(prefix)) {
                activeCommentEdits.delete(key);
                changed = true;
            }
        }
    }

    if (changed) {
        broadcastEditState();
    }
}

function releaseCommentLock(postId, commentId) {
    if (activeCommentEdits.delete(`${postId}:${commentId}`)) {
        broadcastEditState();
    }
}

function emitPostChanged({ action, post = null, postId, log = null }) {
    if (!ioInstance) return;

    ioInstance.to(ROOM_AUTHENTICATED).emit('posts:changed', {
        action,
        post,
        postId: String(postId)
    });

    if (log) {
        ioInstance.to(ROOM_AUTHENTICATED).emit('activity:new', log);
    }
}

function getSocketCorsOrigin() {
    const raw = process.env.CORS_ORIGIN;
    if (!raw || raw.trim() === '*') {
        return '*';
    }
    return raw
        .split(',')
        .map((item) => item.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}

function initSocket(server) {
    ioInstance = new Server(server, {
        cors: {
            origin: getSocketCorsOrigin(),
            credentials: true
        }
    });

    ioInstance.use((socket, next) => {
        const authToken = socket.handshake.auth?.token;
        const headerToken = socket.handshake.headers?.authorization?.startsWith('Bearer ')
            ? socket.handshake.headers.authorization.split(' ')[1]
            : null;
        const token = authToken || headerToken;

        if (!token) {
            return next(new Error('Токен авторизации не предоставлен'));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = {
                id: decoded.id,
                email: decoded.email,
                role: decoded.role
            };
            return next();
        } catch (error) {
            return next(new Error('Недействительный или просроченный токен'));
        }
    });

    ioInstance.on('connection', (socket) => {
        const userKey = String(socket.user.id);
        const isAdmin = socket.user.role === 'admin';

        socket.join(ROOM_AUTHENTICATED);
        if (isAdmin) {
            socket.join(ROOM_ADMINS);
        }

        let entry = onlineUsers.get(userKey);
        const isFirstSession = !entry;
        if (!entry) {
            entry = {
                id: socket.user.id,
                email: socket.user.email,
                role: socket.user.role,
                sockets: new Set(),
                connectedAt: new Date().toISOString()
            };
            onlineUsers.set(userKey, entry);
        }
        entry.sockets.add(socket.id);

        socket.emit('edit:state', getEditSnapshot());

        if (isFirstSession) {
            ioInstance.to(ROOM_ADMINS).emit('presence:notification', {
                type: 'connect',
                user: {
                    id: socket.user.id,
                    email: socket.user.email,
                    role: socket.user.role
                },
                timestamp: new Date().toISOString()
            });
        }
        ioInstance.to(ROOM_ADMINS).emit('presence:list', getOnlineUsersList());

        socket.on('post:edit:start', ({ postId } = {}) => {
            if (!isAdmin || !postId) return;
            startLock(activePostEdits, String(postId), { postId: String(postId) }, socket);
        });

        socket.on('post:edit:typing', ({ postId, isTyping } = {}) => {
            if (!isAdmin || !postId) return;
            updateLockTyping(activePostEdits, String(postId), isTyping, socket);
        });

        socket.on('post:edit:stop', ({ postId } = {}) => {
            if (!isAdmin || !postId) return;
            stopLock(activePostEdits, String(postId), socket);
        });

        socket.on('comment:edit:start', ({ postId, commentId } = {}) => {
            if (!isAdmin || !postId || !commentId) return;
            const key = `${postId}:${commentId}`;
            startLock(
                activeCommentEdits,
                key,
                { postId: String(postId), commentId: String(commentId) },
                socket
            );
        });

        socket.on('comment:edit:typing', ({ postId, commentId, isTyping } = {}) => {
            if (!isAdmin || !postId || !commentId) return;
            updateLockTyping(activeCommentEdits, `${postId}:${commentId}`, isTyping, socket);
        });

        socket.on('comment:edit:stop', ({ postId, commentId } = {}) => {
            if (!isAdmin || !postId || !commentId) return;
            stopLock(activeCommentEdits, `${postId}:${commentId}`, socket);
        });

        socket.on('disconnect', () => {
            const current = onlineUsers.get(userKey);
            if (current) {
                current.sockets.delete(socket.id);
                if (current.sockets.size === 0) {
                    onlineUsers.delete(userKey);
                    ioInstance.to(ROOM_ADMINS).emit('presence:notification', {
                        type: 'disconnect',
                        user: {
                            id: socket.user.id,
                            email: socket.user.email,
                            role: socket.user.role
                        },
                        timestamp: new Date().toISOString()
                    });
                }
            }

            ioInstance.to(ROOM_ADMINS).emit('presence:list', getOnlineUsersList());
            releaseLocksBySocket(socket.id);
        });
    });

    return ioInstance;
}

module.exports = {
    initSocket,
    releasePostLocks,
    releaseCommentLock,
    emitPostChanged
};
