const {
    escapeRegex,
    calculatePostER,
    buildExportQuery,
    sortExportPosts,
    formatPostsAsJson,
    formatPostsAsCsv,
    buildExportFilename
} = require('../services/postExportService');
const { parseCliArgs, buildSimulatedPost } = require('../scripts/simulateStream');

describe('postExportService & simulator helpers', () => {
    test('escapeRegex escapes special characters', () => {
        expect(escapeRegex('a+b*(c)?')).toBe('a\\+b\\*\\(c\\)\\?');
    });

    test('calculatePostER calculates engagement rate safely', () => {
        expect(calculatePostER({ likes: 40, views: 1000, comments: [{}, {}] })).toBe(4.2);
        expect(calculatePostER({ likes: 10, views: 0 })).toBe(0);
        expect(calculatePostER(null)).toBe(0);
    });

    test('buildExportQuery builds Mongo filter and detects empty ids', () => {
        const res = buildExportQuery({
            search: 'релиз',
            platform: 'Twitter',
            sentiment: 'POSITIVE',
            tag: '#скорость',
            source: 'simulator',
            sortBy: 'er'
        });
        expect(res.isEmpty).toBe(false);
        expect(res.sortBy).toBe('er');
        expect(res.filter.platform).toBe('Twitter');
        expect(res.filter.sentiment).toBe('positive');
        expect(res.filter.source).toBe('simulator');
        expect(res.filter.text).toEqual({ $regex: 'релиз', $options: 'i' });
        expect(res.filter.tags).toEqual({
            $elemMatch: { $regex: '^скорость$', $options: 'i' }
        });

        const emptyIds = buildExportQuery({ ids: 'bad-id,123' });
        expect(emptyIds.isEmpty).toBe(true);

        const validIds = buildExportQuery({ ids: '507f1f77bcf86cd799439011' });
        expect(validIds.isEmpty).toBe(false);
        expect(validIds.filter._id).toEqual({ $in: ['507f1f77bcf86cd799439011'] });
    });

    test('sortExportPosts sorts by likes, views, er, and newest', () => {
        const items = [
            { id: '1', likes: 10, views: 100, comments: [], createdAt: '2026-12-01T00:00:00.000Z' },
            { id: '2', likes: 50, views: 2000, comments: [], createdAt: '2026-12-03T00:00:00.000Z' },
            { id: '3', likes: 30, views: 500, comments: [{}], createdAt: '2026-12-02T00:00:00.000Z' }
        ];
        expect(sortExportPosts(items, 'likes').map((p) => p.id)).toEqual(['2', '3', '1']);
        expect(sortExportPosts(items, 'views').map((p) => p.id)).toEqual(['2', '3', '1']);
        expect(sortExportPosts(items, 'er').map((p) => p.id)).toEqual(['1', '3', '2']);
        expect(sortExportPosts(items, 'id').map((p) => p.id)).toEqual(['2', '3', '1']);
    });

    test('formatPostsAsJson and formatPostsAsCsv serialize posts properly', () => {
        const posts = [
            {
                id: 'p1',
                platform: 'Telegram',
                sentiment: 'positive',
                sentimentScore: 0.9,
                text: 'Привет, "мир"\nНовая строка',
                likes: 10,
                views: 200,
                tags: ['тег1', 'тег2'],
                comments: [],
                source: 'external',
                createdAt: '2026-12-12T10:00:00.000Z'
            }
        ];

        const jsonPayload = JSON.parse(formatPostsAsJson(posts, { platform: 'Telegram' }));
        expect(jsonPayload.total).toBe(1);
        expect(jsonPayload.filters.platform).toBe('Telegram');
        expect(jsonPayload.posts[0].er).toBe(5);
        expect(jsonPayload.posts[0].source).toBe('external');

        const csv = formatPostsAsCsv(posts);
        expect(csv.startsWith('\uFEFF')).toBe(true);
        expect(csv).toContain('"Привет, ""мир""\nНовая строка"');
        expect(csv).toContain('тег1; тег2');
        expect(buildExportFilename('csv', 'bookmarks')).toMatch(/^sma-bookmarks-\d{4}-\d{2}-\d{2}\.csv$/);
    });

    test('simulator CLI parser and post builder generate valid payloads', () => {
        const parsed = parseCliArgs([
            '--url=https://example.com/',
            '--interval',
            '500',
            '--count',
            '12',
            '--platform',
            'Twitter',
            '--source',
            'external'
        ]);
        expect(parsed).toEqual({
            url: 'https://example.com',
            interval: 500,
            limit: 12,
            platform: 'Twitter',
            source: 'external',
            help: false
        });

        const post = buildSimulatedPost(1, { platform: 'Twitter', source: 'simulator' });
        expect(post.platform).toBe('Twitter');
        expect(post.source).toBe('simulator');
        expect(post.sentiment).toBe('auto');
        expect(post.externalId).toMatch(/^sim-/);
        expect(post.views).toBeGreaterThanOrEqual(post.likes);
    });
});
