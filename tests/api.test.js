process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');

jest.mock('../models/PostMongo', () => ({
    find: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findOneAndUpdate: jest.fn()
}));

jest.mock('../models/ActivityLog', () => ({
    create: jest.fn(),
    find: jest.fn()
}));

jest.mock('../models/UserWorkspace', () => ({
    findOne: jest.fn(),
    create: jest.fn()
}));

jest.mock('../models', () => ({
    sequelize: {
        authenticate: jest.fn()
    },
    User: {
        findOne: jest.fn(),
        create: jest.fn(),
        findByPk: jest.fn()
    }
}));

jest.mock('../socket/socketManager', () => ({
    initSocket: jest.fn(),
    releasePostLocks: jest.fn(),
    releaseCommentLock: jest.fn(),
    emitPostChanged: jest.fn()
}));

const mongoose = require('mongoose');
const Post = require('../models/PostMongo');
const ActivityLog = require('../models/ActivityLog');
const UserWorkspace = require('../models/UserWorkspace');
const { sequelize } = require('../models');
const { app } = require('../app');

function makeToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

describe('SocialMediaAnalyzer API & RBAC', () => {
    const adminToken = makeToken({ id: 1, email: 'admin@test.com', role: 'admin' });
    const userToken = makeToken({ id: 2, email: 'user@test.com', role: 'user' });

    beforeEach(() => {
        jest.clearAllMocks();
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

    test('POST /posts rejects unauthenticated requests with 401', async () => {
        const res = await request(app)
            .post('/posts')
            .send({ text: 'Test post', platform: 'Telegram' });

        expect(res.status).toBe(401);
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
