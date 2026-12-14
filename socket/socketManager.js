const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const ROOM_PUBLIC = 'public';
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

function emitActivityLog(log) {
    if (!ioInstance || !log) return;
    ioInstance.to(ROOM_AUTHENTICATED).emit('activity:new', log);
}

function emitPostChanged({ action, post = null, postId, log = null }) {
    if (!ioInstance) return;

    ioInstance.to(ROOM_PUBLIC).emit('posts:changed', {
        action,
        post,
        postId: String(postId)
    });

    if (log) {
        emitActivityLog(log);
    }
}

function emitPostsBulkDeleted({ source = 'simulator', deletedIds = [], log = null }) {
    if (!ioInstance) return;

    ioInstance.to(ROOM_PUBLIC).emit('posts:bulk-deleted', {
        source,
        deletedIds: deletedIds.map((id) => String(id))
    });

    if (log) {
        emitActivityLog(log);
    }
}

function syncUserSession(updatedUser) {
    if (!ioInstance || !updatedUser) return;
    const userKey = String(updatedUser.id);
    const entry = onlineUsers.get(userKey);
    if (!entry) return;

    entry.email = updatedUser.email;
    entry.role = updatedUser.role;

    for (const socketId of entry.sockets) {
        const targetSocket = ioInstance.sockets.sockets.get(socketId);
        if (!targetSocket) continue;

        targetSocket.user = {
            id: updatedUser.id,
            email: updatedUser.email,
            role: updatedUser.role
        };

        if (updatedUser.role === 'admin') {
            targetSocket.join(ROOM_ADMINS);
        } else {
            targetSocket.leave(ROOM_ADMINS);
            releaseLocksBySocket(socketId);
        }

        targetSocket.emit('user:updated', {
            id: updatedUser.id,
            email: updatedUser.email,
            role: updatedUser.role
        });
    }

    ioInstance.to(ROOM_ADMINS).emit('presence:list', getOnlineUsersList());
}

function revokeUserSessions(userId, message = 'Ваш аккаунт был удалён администратором') {
    if (!ioInstance) return;
    const userKey = String(userId);
    const entry = onlineUsers.get(userKey);
    if (!entry) return;

    const socketIds = Array.from(entry.sockets);
    for (const socketId of socketIds) {
        const targetSocket = ioInstance.sockets.sockets.get(socketId);
        if (!targetSocket) continue;
        releaseLocksBySocket(socketId);
        targetSocket.emit('user:deleted', { message });
        targetSocket.disconnect(true);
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

    ioInstance.use(async (socket, next) => {
        const authToken = socket.handshake.auth?.token;
        const headerToken = socket.handshake.headers?.authorization?.startsWith('Bearer ')
            ? socket.handshake.headers.authorization.split(' ')[1]
            : null;
        const token = authToken || headerToken;

        if (!token) {
            socket.user = null;
            return next();
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findByPk(decoded.id, {
                attributes: ['id', 'email', 'role']
            });

            if (!user) {
                return next(new Error('Пользователь не найден или удалён'));
            }

            socket.user = {
                id: user.id,
                email: user.email,
                role: user.role
            };
            return next();
        } catch (error) {
            return next(new Error('Недействительный или просроченный токен'));
        }
    });

    ioInstance.on('connection', (socket) => {
        socket.join(ROOM_PUBLIC);

        if (!socket.user) {
            return;
        }

        const userKey = String(socket.user.id);

        socket.join(ROOM_AUTHENTICATED);
        if (socket.user.role === 'admin') {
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
        entry.email = socket.user.email;
        entry.role = socket.user.role;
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
            if (socket.user?.role !== 'admin' || !postId) return;
            startLock(activePostEdits, String(postId), { postId: String(postId) }, socket);
        });

        socket.on('post:edit:typing', ({ postId, isTyping } = {}) => {
            if (socket.user?.role !== 'admin' || !postId) return;
            updateLockTyping(activePostEdits, String(postId), isTyping, socket);
        });

        socket.on('post:edit:stop', ({ postId } = {}) => {
            if (socket.user?.role !== 'admin' || !postId) return;
            stopLock(activePostEdits, String(postId), socket);
        });

        socket.on('comment:edit:start', ({ postId, commentId } = {}) => {
            if (socket.user?.role !== 'admin' || !postId || !commentId) return;
            const key = `${postId}:${commentId}`;
            startLock(
                activeCommentEdits,
                key,
                { postId: String(postId), commentId: String(commentId) },
                socket
            );
        });

        socket.on('comment:edit:typing', ({ postId, commentId, isTyping } = {}) => {
            if (socket.user?.role !== 'admin' || !postId || !commentId) return;
            updateLockTyping(activeCommentEdits, `${postId}:${commentId}`, isTyping, socket);
        });

        socket.on('comment:edit:stop', ({ postId, commentId } = {}) => {
            if (socket.user?.role !== 'admin' || !postId || !commentId) return;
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
    emitPostChanged,
    emitPostsBulkDeleted,
    emitActivityLog,
    syncUserSession,
    revokeUserSessions
};
