const mongoose = require('mongoose');

const VALID_FORMATS = ['json', 'csv'];
const VALID_SORT_OPTIONS = ['id', 'er', 'likes', 'views'];

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function calculatePostER(post) {
    if (!post) return 0;
    const views = Number(post.views) || 0;
    if (views <= 0) return 0;
    const likes = Number(post.likes) || 0;
    const commentsCount = Array.isArray(post.comments) ? post.comments.length : 0;
    return Number((((likes + commentsCount) / views) * 100).toFixed(2));
}

function normalizeQueryString(value) {
    if (typeof value !== 'string') return '';
    return value.trim();
}

function buildExportQuery(query = {}) {
    const search = normalizeQueryString(query.search);
    const platform = normalizeQueryString(query.platform) || 'all';
    const sentiment = normalizeQueryString(query.sentiment).toLowerCase() || 'all';
    const tag = normalizeQueryString(query.tag).replace(/^#+/, '');
    const source = normalizeQueryString(query.source).toLowerCase() || 'all';
    const rawSortBy = normalizeQueryString(query.sortBy) || 'id';
    const sortBy = VALID_SORT_OPTIONS.includes(rawSortBy) ? rawSortBy : 'id';

    const filter = {};
    let isEmpty = false;

    if (query.ids !== undefined) {
        const rawIds = Array.isArray(query.ids)
            ? query.ids
            : String(query.ids)
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean);

        const validIds = rawIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (validIds.length === 0) {
            isEmpty = true;
        } else {
            filter._id = { $in: validIds };
        }
    }

    if (search) {
        filter.text = { $regex: escapeRegex(search), $options: 'i' };
    }
    if (platform && platform !== 'all') {
        filter.platform = platform;
    }
    if (sentiment && sentiment !== 'all') {
        filter.sentiment = sentiment;
    }
    if (tag) {
        filter.tags = {
            $elemMatch: { $regex: `^${escapeRegex(tag)}$`, $options: 'i' }
        };
    }
    if (source && source !== 'all') {
        filter.source = source;
    }

    return {
        isEmpty,
        filter,
        sortBy,
        normalizedFilters: {
            search,
            platform,
            sentiment,
            tag,
            source,
            sortBy
        }
    };
}

function sortExportPosts(posts = [], sortBy = 'id') {
    return [...posts].sort((a, b) => {
        if (sortBy === 'likes') return (Number(b.likes) || 0) - (Number(a.likes) || 0);
        if (sortBy === 'views') return (Number(b.views) || 0) - (Number(a.views) || 0);
        if (sortBy === 'er') return calculatePostER(b) - calculatePostER(a);
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;
        return String(b.id || b._id || '').localeCompare(String(a.id || a._id || ''));
    });
}

function serializeExportPost(rawPost) {
    const post = rawPost && typeof rawPost.toJSON === 'function' ? rawPost.toJSON() : rawPost;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    return {
        id: String(post.id || post._id || ''),
        platform: post.platform || '',
        sentiment: post.sentiment || 'neutral',
        sentimentScore: Number(post.sentimentScore) || 0,
        text: post.text || '',
        likes: Number(post.likes) || 0,
        views: Number(post.views) || 0,
        er: calculatePostER(post),
        tags: Array.isArray(post.tags) ? post.tags : [],
        commentsCount: comments.length,
        comments: comments.map((comment) => ({
            id: comment._id ? String(comment._id) : comment.id || '',
            author: comment.author || 'Аноним',
            text: comment.text || '',
            sentiment: comment.sentiment || 'neutral',
            sentimentScore: Number(comment.sentimentScore) || 0,
            likes: Number(comment.likes) || 0,
            createdAt: comment.createdAt || null
        })),
        source: post.source || 'manual',
        createdAt: post.createdAt || null
    };
}

function formatPostsAsJson(posts = [], filters = {}) {
    const serialized = posts.map(serializeExportPost);
    return JSON.stringify(
        {
            exportedAt: new Date().toISOString(),
            total: serialized.length,
            filters,
            posts: serialized
        },
        null,
        2
    );
}

function escapeCsvCell(value) {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function formatPostsAsCsv(posts = []) {
    const headers = [
        'id',
        'platform',
        'sentiment',
        'sentimentScore',
        'text',
        'likes',
        'views',
        'er',
        'commentsCount',
        'tags',
        'source',
        'createdAt'
    ];

    const rows = posts.map((rawPost) => {
        const post = serializeExportPost(rawPost);
        const createdAt = post.createdAt
            ? new Date(post.createdAt).toISOString()
            : '';

        return [
            post.id,
            post.platform,
            post.sentiment,
            post.sentimentScore,
            post.text,
            post.likes,
            post.views,
            post.er,
            post.commentsCount,
            post.tags.join('; '),
            post.source,
            createdAt
        ]
            .map(escapeCsvCell)
            .join(',');
    });

    return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

function buildExportFilename(format = 'json', scope = 'posts') {
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `sma-${scope}-${dateStamp}.${format}`;
}

module.exports = {
    VALID_FORMATS,
    escapeRegex,
    calculatePostER,
    buildExportQuery,
    sortExportPosts,
    serializeExportPost,
    formatPostsAsJson,
    formatPostsAsCsv,
    buildExportFilename
};
