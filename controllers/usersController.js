const bcrypt = require('bcrypt');
const { User } = require('../models');
const ActivityLog = require('../models/ActivityLog');
const UserWorkspace = require('../models/UserWorkspace');
const {
    emitActivityLog,
    syncUserSession,
    revokeUserSessions
} = require('../socket/socketManager');

const VALID_ROLES = ['user', 'admin'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseUserId(rawId) {
    const parsed = Number(rawId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }
    return parsed;
}

function serializeUser(user) {
    return {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

async function recordUserActivity({ action, targetUserId, req, summary, preview = '' }) {
    const created = await ActivityLog.create({
        action,
        entityType: 'user',
        postId: null,
        commentId: null,
        targetUserId,
        actorId: req.user?.id || 0,
        actorEmail: req.user?.email || 'admin',
        summary,
        preview
    });
    return created.toJSON();
}

exports.getAllUsers = async (req, res, next) => {
    try {
        const users = await User.findAll({
            attributes: ['id', 'email', 'role', 'createdAt', 'updatedAt'],
            order: [['createdAt', 'DESC'], ['id', 'DESC']]
        });
        res.status(200).json(users.map(serializeUser));
    } catch (error) {
        next(error);
    }
};

exports.updateUser = async (req, res, next) => {
    try {
        const userId = parseUserId(req.params.id);
        if (!userId) {
            return res.status(400).json({ error: 'Некорректный ID пользователя' });
        }

        const targetUser = await User.findByPk(userId);
        if (!targetUser) {
            return res.status(404).json({ error: `Пользователь с ID ${userId} не найден` });
        }

        const { email, role, password } = req.body || {};
        const updates = {};
        const changeLabels = [];

        if (email !== undefined) {
            const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
            if (!EMAIL_REGEX.test(normalizedEmail)) {
                return res.status(400).json({ error: 'Укажите корректный email' });
            }
            if (normalizedEmail !== targetUser.email) {
                const duplicate = await User.findOne({ where: { email: normalizedEmail } });
                if (duplicate && duplicate.id !== targetUser.id) {
                    return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
                }
                updates.email = normalizedEmail;
                changeLabels.push(`email: ${targetUser.email} -> ${normalizedEmail}`);
            }
        }

        if (role !== undefined) {
            const normalizedRole = typeof role === 'string' ? role.trim().toLowerCase() : '';
            if (!VALID_ROLES.includes(normalizedRole)) {
                return res.status(400).json({ error: "Роль должна быть 'user' или 'admin'" });
            }
            if (targetUser.id === req.user.id && normalizedRole !== 'admin') {
                return res.status(400).json({
                    error: 'Нельзя снять права администратора с самого себя'
                });
            }
            if (targetUser.role === 'admin' && normalizedRole !== 'admin') {
                const adminsCount = await User.count({ where: { role: 'admin' } });
                if (adminsCount <= 1) {
                    return res.status(400).json({
                        error: 'Нельзя понизить последнего администратора в системе'
                    });
                }
            }
            if (normalizedRole !== targetUser.role) {
                updates.role = normalizedRole;
                changeLabels.push(`роль: ${targetUser.role} -> ${normalizedRole}`);
            }
        }

        if (password !== undefined && password !== '') {
            if (typeof password !== 'string' || password.trim().length < 6) {
                return res.status(400).json({
                    error: 'Новый пароль должен содержать не менее 6 символов'
                });
            }
            updates.passwordHash = await bcrypt.hash(password, 10);
            changeLabels.push('сброшен пароль');
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'Нет изменений для сохранения' });
        }

        await targetUser.update(updates);

        const serialized = serializeUser(targetUser);
        const log = await recordUserActivity({
            action: 'user_update',
            targetUserId: serialized.id,
            req,
            summary: `Админ ${req.user.email} обновил пользователя ${serialized.email}`,
            preview: changeLabels.join('; ')
        });
        emitActivityLog(log);
        syncUserSession(serialized);

        return res.status(200).json({
            message: 'Данные пользователя обновлены',
            user: serialized
        });
    } catch (error) {
        return next(error);
    }
};

exports.deleteUser = async (req, res, next) => {
    try {
        const userId = parseUserId(req.params.id);
        if (!userId) {
            return res.status(400).json({ error: 'Некорректный ID пользователя' });
        }

        const targetUser = await User.findByPk(userId);
        if (!targetUser) {
            return res.status(404).json({ error: `Пользователь с ID ${userId} не найден` });
        }

        if (targetUser.id === req.user.id) {
            return res.status(400).json({ error: 'Нельзя удалить собственную учётную запись' });
        }

        if (targetUser.role === 'admin') {
            const adminsCount = await User.count({ where: { role: 'admin' } });
            if (adminsCount <= 1) {
                return res.status(400).json({
                    error: 'Нельзя удалить последнего администратора в системе'
                });
            }
        }

        const deletedSnapshot = serializeUser(targetUser);
        await targetUser.destroy();
        await UserWorkspace.deleteOne({ userId: deletedSnapshot.id });

        const log = await recordUserActivity({
            action: 'user_delete',
            targetUserId: deletedSnapshot.id,
            req,
            summary: `Админ ${req.user.email} удалил пользователя ${deletedSnapshot.email}`,
            preview: `ID #${deletedSnapshot.id} (${deletedSnapshot.role})`
        });
        emitActivityLog(log);
        revokeUserSessions(deletedSnapshot.id);

        return res.status(200).json({
            message: `Пользователь ${deletedSnapshot.email} удалён`,
            user: deletedSnapshot
        });
    } catch (error) {
        return next(error);
    }
};
