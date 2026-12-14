const Post = require('../models/PostMongo');
const { analyzeSentiment } = require('../services/sentimentAnalyzer');
const { emitPostChanged } = require('../socket/socketManager');

const VALID_SENTIMENTS = ['positive', 'neutral', 'negative'];
const VALID_INGEST_SOURCES = ['external', 'simulator'];
const MAX_BATCH_SIZE = 50;
const MAX_TEXT_LENGTH = 5000;
const MAX_PLATFORM_LENGTH = 60;
const MAX_TAGS = 15;
const MAX_COMMENTS = 20;

function normalizeSentiment(value, fallback = 'neutral') {
    if (typeof value !== 'string') return fallback;
    const normalized = value.trim().toLowerCase();
    return VALID_SENTIMENTS.includes(normalized) ? normalized : fallback;
}

function resolveSentiment(text, requestedSentiment) {
    const analysis = analyzeSentiment(text);
    if (!requestedSentiment || String(requestedSentiment).trim().toLowerCase() === 'auto') {
        return {
            sentiment: analysis.sentiment,
            sentimentScore: analysis.score
        };
    }
    return {
        sentiment: normalizeSentiment(requestedSentiment, analysis.sentiment),
        sentimentScore: analysis.score
    };
}

function normalizeTags(tags) {
    const raw = Array.isArray(tags)
        ? tags
        : typeof tags === 'string'
            ? tags.split(',')
            : [];
    const seen = new Set();
    const result = [];
    for (const item of raw) {
        if (typeof item !== 'string') continue;
        const cleaned = item.trim().replace(/^#+/, '').slice(0, 40);
        const key = cleaned.toLowerCase();
        if (cleaned && !seen.has(key)) {
            seen.add(key);
            result.push(cleaned);
            if (result.length >= MAX_TAGS) break;
        }
    }
    return result;
}

function normalizeComments(comments) {
    if (comments === undefined) return { comments: [] };
    if (!Array.isArray(comments)) {
        return { error: "Поле 'comments' должно быть массивом" };
    }
    if (comments.length > MAX_COMMENTS) {
        return { error: `Максимум ${MAX_COMMENTS} комментариев на один пост` };
    }

    const result = [];
    for (const item of comments) {
        if (!item || typeof item !== 'object') {
            return { error: 'Каждый комментарий должен быть объектом' };
        }
        const text = typeof item.text === 'string' ? item.text.trim() : '';
        if (!text || text.length > 2000) {
            return { error: "Каждый комментарий должен содержать непустое поле 'text' до 2000 символов" };
        }
        const resolved = resolveSentiment(text, item.sentiment);
        const author =
            typeof item.author === 'string' && item.author.trim()
                ? item.author.trim().slice(0, 80)
                : 'Аноним';
        result.push({
            author,
            text,
            sentiment: resolved.sentiment,
            sentimentScore: resolved.sentimentScore,
            likes: Math.max(0, Number(item.likes) || 0)
        });
    }
    return { comments: result };
}

function validateAndPreparePost(raw) {
    if (!raw || typeof raw !== 'object') {
        return { error: 'Тело поста должно быть JSON-объектом' };
    }

    const text = typeof raw.text === 'string' ? raw.text.trim() : '';
    if (!text) {
        return { error: "Поле 'text' обязательно и должно быть непустой строкой" };
    }
    if (text.length > MAX_TEXT_LENGTH) {
        return { error: `Длина поля 'text' не должна превышать ${MAX_TEXT_LENGTH} символов` };
    }

    const platform = typeof raw.platform === 'string' ? raw.platform.trim() : '';
    if (!platform) {
        return { error: "Поле 'platform' обязательно и должно быть непустой строкой" };
    }
    if (platform.length > MAX_PLATFORM_LENGTH) {
        return { error: `Длина поля 'platform' не должна превышать ${MAX_PLATFORM_LENGTH} символов` };
    }

    const commentsResult = normalizeComments(raw.comments);
    if (commentsResult.error) {
        return { error: commentsResult.error };
    }

    const resolved = resolveSentiment(text, raw.sentiment);
    const requestedSource =
        typeof raw.source === 'string' ? raw.source.trim().toLowerCase() : 'external';
    const source = VALID_INGEST_SOURCES.includes(requestedSource) ? requestedSource : 'external';

    const payload = {
        text,
        platform,
        sentiment: resolved.sentiment,
        sentimentScore: resolved.sentimentScore,
        likes: Math.max(0, Number(raw.likes) || 0),
        views: Math.max(0, Number(raw.views) || 0),
        tags: normalizeTags(raw.tags),
        comments: commentsResult.comments,
        source
    };

    if (raw.externalId !== undefined && raw.externalId !== null && String(raw.externalId).trim() !== '') {
        payload.externalId = String(raw.externalId).trim().slice(0, 120);
    }

    return { payload };
}

async function saveSingleIngestedPost(payload) {
    if (payload.externalId) {
        const existing = await Post.findOne({ externalId: payload.externalId });
        if (existing) {
            return { duplicate: true, post: existing };
        }
    }

    try {
        const created = await Post.create(payload);
        const serializedPost = typeof created.toJSON === 'function' ? created.toJSON() : created;
        emitPostChanged({
            action: 'create',
            post: serializedPost,
            postId: serializedPost.id || serializedPost._id,
            log: null
        });
        return { duplicate: false, post: created };
    } catch (error) {
        if (error && error.code === 11000 && payload.externalId) {
            const existing = await Post.findOne({ externalId: payload.externalId });
            if (existing) {
                return { duplicate: true, post: existing };
            }
        }
        throw error;
    }
}

exports.ingestPosts = async (req, res, next) => {
    try {
        const body = req.body;
        const isBatch = body && Array.isArray(body.posts);

        if (isBatch) {
            if (body.posts.length === 0) {
                return res.status(400).json({ error: "Массив 'posts' не должен быть пустым" });
            }
            if (body.posts.length > MAX_BATCH_SIZE) {
                return res.status(400).json({
                    error: `Максимум ${MAX_BATCH_SIZE} постов в одном пакетном запросе`
                });
            }

            const preparedItems = [];
            for (let index = 0; index < body.posts.length; index += 1) {
                const { payload, error } = validateAndPreparePost(body.posts[index]);
                if (error) {
                    return res.status(400).json({ error: `Элемент #${index + 1}: ${error}` });
                }
                preparedItems.push(payload);
            }

            const createdPosts = [];
            let duplicates = 0;
            for (const payload of preparedItems) {
                const result = await saveSingleIngestedPost(payload);
                if (result.duplicate) {
                    duplicates += 1;
                } else {
                    createdPosts.push(result.post);
                }
            }

            return res.status(201).json({
                created: createdPosts.length,
                duplicates,
                posts: createdPosts
            });
        }

        const { payload, error } = validateAndPreparePost(body);
        if (error) {
            return res.status(400).json({ error });
        }

        const result = await saveSingleIngestedPost(payload);
        if (result.duplicate) {
            return res.status(200).json({
                duplicate: true,
                post: result.post
            });
        }

        return res.status(201).json(result.post);
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: error.message });
        }
        return next(error);
    }
};
