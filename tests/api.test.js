process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');

jest.mock('../models/PostMongo', () => ({
    find: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findOneAndUpdate: jest.fn(),
    deleteMany: jest.fn()
}));

jest.mock('../models/ActivityLog', () => ({
    create: jest.fn(),
    find: jest.fn()
}));

jest.mock('../models/UserWorkspace', () => ({
    findOne: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn()
}));

jest.mock('../models', () => ({
    sequelize: {
        authenticate: jest.fn()
    },
    User: {
        findOne: jest.fn(),
        findAll: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        findByPk: jest.fn()
    }
}));

jest.mock('../socket/socketManager', () => ({
    initSocket: jest.fn(),
    releasePostLocks: jest.fn(),
    releaseCommentLock: jest.fn(),
    emitPostChanged: jest.fn(),
    emitPostsBulkDeleted: jest.fn(),
    emitActivityLog: jest.fn(),
    syncUserSession: jest.fn(),
    revokeUserSessions: jest.fn()
}));

const mongoose = require('mongoose');
const Post = require('../models/PostMongo');
const ActivityLog = require('../models/ActivityLog');
const UserWorkspace = require('../models/UserWorkspace');
const { sequelize, User } = require('../models');
const socketManager = require('../socket/socketManager');
const { app } = require('../app');

function makeToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

describe('SocialMediaAnalyzer API & RBAC', () => {
    const adminToken = makeToken({ id: 1, email: 'admin@test.com', role: 'admin' });
    const userToken = makeToken({ id: 2, email: 'user@test.com', role: 'user' });

    beforeEach(() => {
        jest.clearAllMocks();
        User.findByPk.mockImplementation(async (id) => {
            if (Number(id) === 1) {
                return { id: 1, email: 'admin@test.com', role: 'admin' };
            }
            if (Number(id) === 2) {
                return { id: 2, email: 'user@test.com', role: 'user' };
            }
            return null;
        });
    });

    test('POST /posts/analyze analyzes text publicly and validates empty input', async () => {
        const okRes = await request(app)
            .post('/posts/analyze')
            .send({ text: 'Отличный релиз, очень быстрый и стабильный!' });

        expect(okRes.status).toBe(200);
        expect(okRes.body.sentiment).toBe('positive');
        expect(okRes.body.score).toBeGreaterThan(0);

        const badRes = await request(app).post('/posts/analyze').send({ text: '   ' });
        expect(badRes.status).toBe(400);
    });

    test('GET /posts is publicly accessible', async () => {
        const mockPosts = [{ id: '1', text: 'Demo', platform: 'Telegram', sentiment: 'neutral' }];
        Post.find.mockReturnValue({
            sort: jest.fn().mockResolvedValue(mockPosts)
        });

        const res = await request(app).get('/posts');
        expect(res.status).toBe(200);
        expect(res.body).toEqual(mockPosts);
    });

    test('GET /posts/export returns JSON and CSV with filters, ER, and validates format', async () => {
        const mockPosts = [
            {
                id: '507f1f77bcf86cd799439011',
                text: 'Отличный релиз, "быстрый"',
                platform: 'Twitter',
                sentiment: 'positive',
                sentimentScore: 1,
                likes: 50,
                views: 1000,
                tags: ['релиз'],
                comments: [{ _id: 'c1', author: 'Иван', text: 'Класс', sentiment: 'positive', likes: 2 }],
                source: 'manual',
                createdAt: '2026-12-10T10:00:00.000Z'
            }
        ];

        Post.find.mockReturnValue({
            sort: jest.fn().mockResolvedValue(mockPosts)
        });

        const jsonRes = await request(app).get('/posts/export?format=json&platform=Twitter&sortBy=er');
        expect(jsonRes.status).toBe(200);
        expect(jsonRes.headers['content-disposition']).toMatch(/sma-posts-.*\.json/);
        const parsed = JSON.parse(jsonRes.text);
        expect(parsed.total).toBe(1);
        expect(parsed.filters.platform).toBe('Twitter');
        expect(parsed.posts[0].er).toBe(5.1);

        const csvRes = await request(app).get('/posts/export?format=csv&platform=Twitter');
        expect(csvRes.status).toBe(200);
        expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
        expect(csvRes.text.startsWith('\uFEFFid,platform,sentiment')).toBe(true);
        expect(csvRes.text).toContain('"Отличный релиз, ""быстрый"""');

        const emptyIdsRes = await request(app).get('/posts/export?format=json&ids=not-an-objectid');
        expect(emptyIdsRes.status).toBe(200);
        expect(JSON.parse(emptyIdsRes.text).total).toBe(0);

        const badFormatRes = await request(app).get('/posts/export?format=xml');
        expect(badFormatRes.status).toBe(400);
    });

    test('POST /posts rejects unauthenticated requests with 401', async () => {
        const res = await request(app)
            .post('/posts')
            .send({ text: 'Test post', platform: 'Telegram' });

        expect(res.status).toBe(401);
    });

    test('authMiddleware rejects deleted user with 401 and demoted admin with 403', async () => {
        User.findByPk.mockResolvedValueOnce(null);
        const deletedRes = await request(app)
            .get('/workspace')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(deletedRes.status).toBe(401);

        User.findByPk.mockResolvedValueOnce({ id: 1, email: 'admin@test.com', role: 'user' });
        const demotedRes = await request(app)
            .post('/posts')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ text: 'Test post', platform: 'Telegram' });
        expect(demotedRes.status).toBe(403);
    });

    test('POST /posts rejects regular user role with 403', async () => {
        const res = await request(app)
            .post('/posts')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ text: 'Test post', platform: 'Telegram' });

        expect(res.status).toBe(403);
    });

    test('POST /posts allows admin and auto-detects sentiment when set to auto', async () => {
        const createdDoc = {
            id: 'post-123',
            text: 'Отличный сервис, очень круто!',
            platform: 'Telegram',
            sentiment: 'positive',
            sentimentScore: 1,
            likes: 10,
            views: 100,
            tags: ['релиз'],
            toJSON() {
                return {
                    id: this.id,
                    text: this.text,
                    platform: this.platform,
                    sentiment: this.sentiment,
                    sentimentScore: this.sentimentScore,
                    likes: this.likes,
                    views: this.views,
                    tags: this.tags
                };
            }
        };

        Post.create.mockResolvedValue(createdDoc);
        ActivityLog.create.mockResolvedValue({
            toJSON: () => ({ id: 'log-1', summary: 'created' })
        });

        const res = await request(app)
            .post('/posts')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                text: 'Отличный сервис, очень круто!',
                platform: 'Telegram',
                sentiment: 'auto',
                likes: 10,
                views: 100,
                tags: ['релиз']
            });

        expect(res.status).toBe(201);
        expect(Post.create).toHaveBeenCalledWith(
            expect.objectContaining({
                sentiment: 'positive',
                sentimentScore: expect.any(Number)
            })
        );
    });

    test('GET /users requires admin role and lists users without passwordHash', async () => {
        const unauthRes = await request(app).get('/users');
        expect(unauthRes.status).toBe(401);

        const forbiddenRes = await request(app)
            .get('/users')
            .set('Authorization', `Bearer ${userToken}`);
        expect(forbiddenRes.status).toBe(403);

        User.findAll.mockResolvedValue([
            { id: 1, email: 'admin@test.com', role: 'admin', createdAt: '2026-12-01T00:00:00.000Z' },
            { id: 2, email: 'user@test.com', role: 'user', createdAt: '2026-12-02T00:00:00.000Z' }
        ]);

        const okRes = await request(app)
            .get('/users')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(okRes.status).toBe(200);
        expect(okRes.body).toHaveLength(2);
        expect(okRes.body[0].passwordHash).toBeUndefined();
    });

    test('PATCH /users/:id updates user, blocks self-demotion and duplicates, syncs session', async () => {
        const targetRecord = {
            id: 2,
            email: 'user@test.com',
            role: 'user',
            createdAt: '2026-12-02T00:00:00.000Z',
            updatedAt: '2026-12-02T00:00:00.000Z',
            update: jest.fn(async function applyUpdates(patch) {
                Object.assign(this, patch);
                return this;
            })
        };

        User.findByPk.mockImplementation(async (id) => {
            if (Number(id) === 1) {
                return { id: 1, email: 'admin@test.com', role: 'admin', update: jest.fn() };
            }
            if (Number(id) === 2) {
                return targetRecord;
            }
            return null;
        });
        User.findOne.mockResolvedValue(null);
        ActivityLog.create.mockResolvedValue({
            toJSON: () => ({ id: 'log-u1', summary: 'updated user' })
        });

        const selfDemoteRes = await request(app)
            .patch('/users/1')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ role: 'user' });
        expect(selfDemoteRes.status).toBe(400);

        const shortPassRes = await request(app)
            .patch('/users/2')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ password: '123' });
        expect(shortPassRes.status).toBe(400);

        const okRes = await request(app)
            .patch('/users/2')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: 'newuser@test.com', role: 'admin', password: 'newpassword123' });
        expect(okRes.status).toBe(200);
        expect(okRes.body.user.email).toBe('newuser@test.com');
        expect(okRes.body.user.role).toBe('admin');
        expect(socketManager.syncUserSession).toHaveBeenCalledWith(
            expect.objectContaining({ id: 2, email: 'newuser@test.com', role: 'admin' })
        );
        expect(socketManager.emitActivityLog).toHaveBeenCalled();

        User.findOne.mockResolvedValueOnce({ id: 99, email: 'taken@test.com' });
        const dupRes = await request(app)
            .patch('/users/2')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ email: 'taken@test.com' });
        expect(dupRes.status).toBe(409);
    });

    test('DELETE /users/:id blocks self-deletion, deletes target, cleans workspace, revokes sockets', async () => {
        const targetRecord = {
            id: 2,
            email: 'user@test.com',
            role: 'user',
            destroy: jest.fn().mockResolvedValue(true)
        };

        User.findByPk.mockImplementation(async (id) => {
            if (Number(id) === 1) {
                return { id: 1, email: 'admin@test.com', role: 'admin', destroy: jest.fn() };
            }
            if (Number(id) === 2) {
                return targetRecord;
            }
            return null;
        });
        UserWorkspace.deleteOne.mockResolvedValue({ deletedCount: 1 });
        ActivityLog.create.mockResolvedValue({
            toJSON: () => ({ id: 'log-u2', summary: 'deleted user' })
        });

        const selfDelRes = await request(app)
            .delete('/users/1')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(selfDelRes.status).toBe(400);

        const missingRes = await request(app)
            .delete('/users/999')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(missingRes.status).toBe(404);

        const okRes = await request(app)
            .delete('/users/2')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(okRes.status).toBe(200);
        expect(targetRecord.destroy).toHaveBeenCalledTimes(1);
        expect(UserWorkspace.deleteOne).toHaveBeenCalledWith({ userId: 2 });
        expect(socketManager.revokeUserSessions).toHaveBeenCalledWith(2);
    });

    test('POST /integrations/posts accepts public single/batch posts with dedup and no ActivityLog spam', async () => {
        Post.findOne.mockResolvedValue(null);
        Post.create.mockImplementation(async (payload) => ({
            id: 'ext-post-1',
            ...payload,
            toJSON() {
                return { id: this.id, ...payload };
            }
        }));

        const badRes = await request(app)
            .post('/integrations/posts')
            .send({ text: '', platform: 'Twitter' });
        expect(badRes.status).toBe(400);

        const singleRes = await request(app)
            .post('/integrations/posts')
            .send({
                text: 'Отличный поток событий из Twitter, работает быстро!',
                platform: 'Twitter',
                likes: 42,
                views: 900,
                tags: ['#realtime', 'api'],
                source: 'simulator',
                externalId: 'sim-001',
                comments: [{ author: 'Анна', text: 'Супер, очень удобно!' }]
            });
        expect(singleRes.status).toBe(201);
        expect(singleRes.body.sentiment).toBe('positive');
        expect(singleRes.body.source).toBe('simulator');
        expect(ActivityLog.create).not.toHaveBeenCalled();
        expect(socketManager.emitPostChanged).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'create', log: null })
        );

        Post.findOne.mockResolvedValueOnce({ id: 'ext-post-1', externalId: 'sim-001' });
        const dupRes = await request(app)
            .post('/integrations/posts')
            .send({
                text: 'Повторный запрос с тем же externalId',
                platform: 'Twitter',
                externalId: 'sim-001'
            });
        expect(dupRes.status).toBe(200);
        expect(dupRes.body.duplicate).toBe(true);

        const batchRes = await request(app)
            .post('/integrations/posts')
            .send({
                posts: [
                    { text: 'Первый пакетный пост — ужасный баг и сбой', platform: 'VK' },
                    { text: 'Второй пакетный пост с анонсом вебинара', platform: 'Telegram' }
                ]
            });
        expect(batchRes.status).toBe(201);
        expect(batchRes.body.created).toBe(2);
        expect(batchRes.body.duplicates).toBe(0);
    });

    test('DELETE /posts/simulated requires admin and clears simulator posts with bulk broadcast', async () => {
        const forbiddenRes = await request(app)
            .delete('/posts/simulated')
            .set('Authorization', `Bearer ${userToken}`);
        expect(forbiddenRes.status).toBe(403);

        Post.find.mockResolvedValue([{ _id: 'sim-1' }, { _id: 'sim-2' }]);
        Post.deleteMany.mockResolvedValue({ deletedCount: 2 });
        ActivityLog.create.mockResolvedValue({
            toJSON: () => ({ id: 'log-clear', summary: 'cleared simulated' })
        });

        const okRes = await request(app)
            .delete('/posts/simulated')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(okRes.status).toBe(200);
        expect(okRes.body.deletedCount).toBe(2);
        expect(Post.deleteMany).toHaveBeenCalledWith({ source: 'simulator' });
        expect(socketManager.emitPostsBulkDeleted).toHaveBeenCalledWith(
            expect.objectContaining({
                source: 'simulator',
                deletedIds: ['sim-1', 'sim-2']
            })
        );
    });

    test('GET /workspace requires auth and works for regular user role', async () => {
        const unauthRes = await request(app).get('/workspace');
        expect(unauthRes.status).toBe(401);

        UserWorkspace.findOne.mockResolvedValue({
            toJSON: () => ({
                bookmarks: ['post-1'],
                filterPresets: [{ id: 'p1', name: 'Telegram Negative', platform: 'Telegram' }]
            })
        });

        const userRes = await request(app)
            .get('/workspace')
            .set('Authorization', `Bearer ${userToken}`);

        expect(userRes.status).toBe(200);
        expect(userRes.body.bookmarks).toEqual(['post-1']);
        expect(userRes.body.filterPresets).toHaveLength(1);
    });

    test('POST /workspace/bookmarks/toggle toggles bookmarks for regular user', async () => {
        const workspaceDoc = {
            userId: 2,
            bookmarks: ['post-1'],
            filterPresets: [],
            save: jest.fn().mockResolvedValue(true)
        };
        UserWorkspace.findOne.mockResolvedValue(workspaceDoc);

        const addRes = await request(app)
            .post('/workspace/bookmarks/toggle')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ postId: 'post-2' });

        expect(addRes.status).toBe(200);
        expect(addRes.body.bookmarked).toBe(true);
        expect(addRes.body.bookmarks).toEqual(['post-2', 'post-1']);

        const removeRes = await request(app)
            .post('/workspace/bookmarks/toggle')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ postId: 'post-2' });

        expect(removeRes.status).toBe(200);
        expect(removeRes.body.bookmarked).toBe(false);
        expect(removeRes.body.bookmarks).toEqual(['post-1']);
    });

    test('POST /workspace/presets creates preset and validates name', async () => {
        const workspaceDoc = {
            userId: 2,
            bookmarks: [],
            filterPresets: [],
            save: jest.fn().mockResolvedValue(true),
            toJSON() {
                return {
                    bookmarks: this.bookmarks,
                    filterPresets: this.filterPresets.map((item, idx) => ({
                        ...item,
                        id: `preset-${idx}`
                    }))
                };
            }
        };
        UserWorkspace.findOne.mockResolvedValue(workspaceDoc);

        const badRes = await request(app)
            .post('/workspace/presets')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ name: '' });
        expect(badRes.status).toBe(400);

        const okRes = await request(app)
            .post('/workspace/presets')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ name: 'Негатив VK', platform: 'VK', sentiment: 'negative' });

        expect(okRes.status).toBe(201);
        expect(okRes.body.preset.name).toBe('Негатив VK');
        expect(okRes.body.filterPresets).toHaveLength(1);
    });

    test('DELETE /workspace/presets/:presetId deletes existing preset and returns 404 for unknown', async () => {
        const workspaceDoc = {
            userId: 2,
            bookmarks: [],
            filterPresets: [{ _id: 'p-1', name: 'Telegram Top' }],
            save: jest.fn().mockResolvedValue(true),
            toJSON() {
                return {
                    bookmarks: this.bookmarks,
                    filterPresets: this.filterPresets
                };
            }
        };
        UserWorkspace.findOne.mockResolvedValue(workspaceDoc);

        const missingRes = await request(app)
            .delete('/workspace/presets/unknown')
            .set('Authorization', `Bearer ${userToken}`);
        expect(missingRes.status).toBe(404);

        const okRes = await request(app)
            .delete('/workspace/presets/p-1')
            .set('Authorization', `Bearer ${userToken}`);
        expect(okRes.status).toBe(200);
        expect(okRes.body.filterPresets).toHaveLength(0);
    });

    test('GET /health reports degraded when databases are disconnected', async () => {
        Object.defineProperty(mongoose.connection, 'readyState', {
            value: 0,
            configurable: true
        });
        sequelize.authenticate.mockRejectedValue(new Error('offline'));

        const res = await request(app).get('/health');
        expect(res.status).toBe(503);
        expect(res.body.status).toBe('degraded');
    });
});
