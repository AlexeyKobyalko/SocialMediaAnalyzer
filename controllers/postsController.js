const Post = require('../models/PostMongo');
const ActivityLog = require('../models/ActivityLog');
const { analyzeSentiment } = require('../services/sentimentAnalyzer');
const {
    VALID_FORMATS,
    buildExportQuery,
    sortExportPosts,
    formatPostsAsJson,
    formatPostsAsCsv,
    buildExportFilename
} = require('../services/postExportService');
const {
    releasePostLocks,
    releaseCommentLock,
    emitPostChanged,
    emitPostsBulkDeleted
} = require('../socket/socketManager');

const VALID_SENTIMENTS = ['positive', 'neutral', 'negative'];

function resolveSentiment(text, requestedSentiment, fallback = 'neutral') {
    const analysis = analyzeSentiment(text);
    if (!requestedSentiment || String(requestedSentiment).trim().toLowerCase() === 'auto') {
        return {
            sentiment: analysis.sentiment,
            sentimentScore: analysis.score
        };
    }
    return {
        sentiment: normalizeSentiment(requestedSentiment, fallback),
        sentimentScore: analysis.score
    };
}

function truncatePreview(text, maxLength = 80) {
    if (typeof text !== 'string') return '';
    const trimmed = text.trim();
    return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength)}...` : trimmed;
}

async function recordActivity({ action, entityType, postId, commentId = null, req, summary, preview = '' }) {
    const actorId = req.user?.id || 0;
    const actorEmail = req.user?.email || 'admin';
    const created = await ActivityLog.create({
        action,
        entityType,
        postId: String(postId),
        commentId: commentId ? String(commentId) : null,
        actorId,
        actorEmail,
        summary,
        preview: truncatePreview(preview)
    });
    return created.toJSON();
}

function normalizeSentiment(value, fallback = 'neutral') {
    if (typeof value !== 'string') return fallback;
    const normalized = value.trim().toLowerCase();
    return VALID_SENTIMENTS.includes(normalized) ? normalized : fallback;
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
        const cleaned = item.trim().replace(/^#+/, '');
        if (cleaned && !seen.has(cleaned)) {
            seen.add(cleaned);
            result.push(cleaned);
        }
    }
    return result;
}

function handleMongooseError(error, res, next) {
    if (error.name === 'CastError' || error.kind === 'ObjectId') {
        return res.status(400).json({ error: 'Некорректный формат ID' });
    }
    if (error.name === 'ValidationError') {
        return res.status(400).json({ error: error.message });
    }
    return next(error);
}

exports.getAllPosts = async (req, res, next) => {
    try {
        const { search } = req.query;
        const filter = {};

        if (search && typeof search === 'string' && search.trim() !== '') {
            filter.text = { $regex: search.trim(), $options: 'i' };
        }

        const posts = await Post.find(filter).sort({ createdAt: -1 });
        res.status(200).json(posts);
    } catch (error) {
        next(error);
    }
};

exports.exportPosts = async (req, res, next) => {
    try {
        const requestedFormat =
            typeof req.query.format === 'string'
                ? req.query.format.trim().toLowerCase()
                : 'json';

        if (!VALID_FORMATS.includes(requestedFormat)) {
            return res.status(400).json({
                error: "Поддерживаются только форматы экспорта 'json' и 'csv'"
            });
        }

        const { isEmpty, filter, sortBy, normalizedFilters } = buildExportQuery(req.query);
        const rawPosts = isEmpty ? [] : await Post.find(filter).sort({ createdAt: -1 });
        const sortedPosts = sortExportPosts(rawPosts, sortBy);
        const scope = req.query.ids !== undefined ? 'bookmarks' : 'posts';
        const filename = buildExportFilename(requestedFormat, scope);

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        if (requestedFormat === 'csv') {
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            return res.status(200).send(formatPostsAsCsv(sortedPosts));
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.status(200).send(formatPostsAsJson(sortedPosts, normalizedFilters));
    } catch (error) {
        return next(error);
    }
};

exports.searchPostsByWord = async (req, res, next) => {
    try {
        const { search } = req.body;

        if (!search || typeof search !== 'string' || search.trim() === '') {
            return res.status(400).json({
                error: "Для выполнения QUERY-запроса передайте поле 'search' в JSON-теле"
            });
        }

        const filteredPosts = await Post.find({
            text: { $regex: search.trim(), $options: 'i' }
        }).sort({ createdAt: -1 });

        res.status(200).json(filteredPosts);
    } catch (error) {
        next(error);
    }
};

exports.getPostById = async (req, res, next) => {
    try {
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ error: `Пост с ID ${req.params.id} не найден` });
        }

        res.status(200).json(post);
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.analyzeText = (req, res) => {
    const { text } = req.body || {};

    if (!text || typeof text !== 'string' || text.trim() === '') {
        return res.status(400).json({ error: "Поле 'text' обязательно для анализа тональности" });
    }

    const analysis = analyzeSentiment(text);
    return res.status(200).json(analysis);
};

exports.createPost = async (req, res, next) => {
    try {
        const { text, platform, sentiment, likes = 0, views = 0, tags = [] } = req.body;

        if (!text || typeof text !== 'string' || text.trim() === '') {
            return res.status(400).json({ error: "Поле 'text' обязательно и должно быть строкой" });
        }
        if (!platform || typeof platform !== 'string' || platform.trim() === '') {
            return res.status(400).json({ error: "Поле 'platform' обязательно и должно быть строкой" });
        }

        const resolved = resolveSentiment(text, sentiment);

        const newPost = await Post.create({
            text: text.trim(),
            platform: platform.trim(),
            sentiment: resolved.sentiment,
            sentimentScore: resolved.sentimentScore,
            likes: Math.max(0, Number(likes) || 0),
            views: Math.max(0, Number(views) || 0),
            tags: normalizeTags(tags)
        });

        const serializedPost = newPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        const log = await recordActivity({
            action: 'post_create',
            entityType: 'post',
            postId: serializedPost.id,
            req,
            summary: `Админ ${actorEmail} добавил пост #${serializedPost.id}`,
            preview: serializedPost.text
        });
        emitPostChanged({
            action: 'create',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(201).json(newPost);
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.updatePost = async (req, res, next) => {
    try {
        const { text, platform, sentiment, likes, views, tags } = req.body;

        if (!text || !platform || !sentiment) {
            return res.status(400).json({
                error: "Для полного обновления (PUT) передайте: 'text', 'platform' и 'sentiment'"
            });
        }

        const resolved = resolveSentiment(text, sentiment);

        const updatedPost = await Post.findByIdAndUpdate(
            req.params.id,
            {
                text: text.trim(),
                platform: platform.trim(),
                sentiment: resolved.sentiment,
                sentimentScore: resolved.sentimentScore,
                likes: Math.max(0, Number(likes) || 0),
                views: Math.max(0, Number(views) || 0),
                tags: normalizeTags(tags)
            },
            { new: true, runValidators: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: `Пост с ID ${req.params.id} не найден` });
        }

        const serializedPost = updatedPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        releasePostLocks(serializedPost.id, false);
        const log = await recordActivity({
            action: 'post_update',
            entityType: 'post',
            postId: serializedPost.id,
            req,
            summary: `Админ ${actorEmail} отредактировал пост #${serializedPost.id}`,
            preview: serializedPost.text
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(200).json(updatedPost);
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.patchPost = async (req, res, next) => {
    try {
        const { text, platform, sentiment, likes, views, tags } = req.body;
        const updateData = {};

        if (text !== undefined) {
            updateData.text = String(text).trim();
            updateData.sentimentScore = analyzeSentiment(updateData.text).score;
        }
        if (platform !== undefined) updateData.platform = String(platform).trim();
        if (sentiment !== undefined) {
            if (String(sentiment).trim().toLowerCase() === 'auto' && text !== undefined) {
                updateData.sentiment = analyzeSentiment(updateData.text).sentiment;
            } else {
                updateData.sentiment = normalizeSentiment(String(sentiment));
            }
        }
        if (likes !== undefined) updateData.likes = Math.max(0, Number(likes) || 0);
        if (views !== undefined) updateData.views = Math.max(0, Number(views) || 0);
        if (tags !== undefined) updateData.tags = normalizeTags(tags);

        const updatedPost = await Post.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: `Пост с ID ${req.params.id} не найден` });
        }

        const serializedPost = updatedPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        releasePostLocks(serializedPost.id, false);
        const log = await recordActivity({
            action: 'post_update',
            entityType: 'post',
            postId: serializedPost.id,
            req,
            summary: `Админ ${actorEmail} обновил пост #${serializedPost.id}`,
            preview: serializedPost.text
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(200).json(updatedPost);
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.clearSimulatedPosts = async (req, res, next) => {
    try {
        const simulatedDocs = await Post.find({ source: 'simulator' }, { _id: 1 });
        const deletedIds = simulatedDocs.map((doc) => String(doc._id || doc.id));

        if (deletedIds.length === 0) {
            return res.status(200).json({
                message: 'Симулированных публикаций не найдено',
                deletedCount: 0,
                deletedIds: []
            });
        }

        await Post.deleteMany({ source: 'simulator' });
        for (const postId of deletedIds) {
            releasePostLocks(postId, true);
        }

        const actorEmail = req.user?.email || 'admin';
        const createdLog = await ActivityLog.create({
            action: 'posts_simulated_clear',
            entityType: 'post',
            postId: null,
            commentId: null,
            targetUserId: null,
            actorId: req.user?.id || 0,
            actorEmail,
            summary: `Админ ${actorEmail} очистил симулированные публикации (${deletedIds.length})`,
            preview: `Удалено постов: ${deletedIds.length}`
        });
        const log = createdLog.toJSON();

        emitPostsBulkDeleted({
            source: 'simulator',
            deletedIds,
            log
        });

        return res.status(200).json({
            message: `Удалено симулированных публикаций: ${deletedIds.length}`,
            deletedCount: deletedIds.length,
            deletedIds
        });
    } catch (error) {
        return next(error);
    }
};

exports.deletePost = async (req, res, next) => {
    try {
        const deletedPost = await Post.findByIdAndDelete(req.params.id);

        if (!deletedPost) {
            return res.status(404).json({ error: `Пост с ID ${req.params.id} не найден` });
        }

        const serializedPost = deletedPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        releasePostLocks(serializedPost.id, true);
        const log = await recordActivity({
            action: 'post_delete',
            entityType: 'post',
            postId: serializedPost.id,
            req,
            summary: `Админ ${actorEmail} удалил пост #${serializedPost.id}`,
            preview: serializedPost.text
        });
        emitPostChanged({
            action: 'delete',
            postId: serializedPost.id,
            log
        });

        res.status(200).json({
            message: `Пост с ID ${req.params.id} успешно удален`,
            post: deletedPost
        });
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.addComment = async (req, res, next) => {
    try {
        const { text, author, sentiment, likes = 0 } = req.body;

        if (!text || typeof text !== 'string' || text.trim() === '') {
            return res.status(400).json({ error: "Поле 'text' для комментария обязательно" });
        }

        const resolved = resolveSentiment(text, sentiment);

        const newComment = {
            text: text.trim(),
            author: author && typeof author === 'string' && author.trim() ? author.trim() : 'Аноним',
            sentiment: resolved.sentiment,
            sentimentScore: resolved.sentimentScore,
            likes: Math.max(0, Number(likes) || 0)
        };

        const updatedPost = await Post.findByIdAndUpdate(
            req.params.id,
            { $push: { comments: newComment } },
            { new: true, runValidators: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: `Пост с ID ${req.params.id} не найден` });
        }

        const serializedPost = updatedPost.toJSON();
        const addedComment = serializedPost.comments[serializedPost.comments.length - 1];
        const actorEmail = req.user?.email || 'admin';
        const log = await recordActivity({
            action: 'comment_create',
            entityType: 'comment',
            postId: serializedPost.id,
            commentId: addedComment?._id ? String(addedComment._id) : null,
            req,
            summary: `Админ ${actorEmail} добавил комментарий к посту #${serializedPost.id}`,
            preview: newComment.text
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(201).json({
            message: 'Комментарий успешно добавлен во вложенную структуру',
            post: updatedPost
        });
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.updateComment = async (req, res, next) => {
    try {
        const { text, author, sentiment, likes } = req.body;

        if (!text || typeof text !== 'string' || text.trim() === '') {
            return res.status(400).json({ error: "Поле 'text' для комментария обязательно" });
        }

        const resolved = resolveSentiment(text, sentiment);

        const updateFields = {
            'comments.$.text': text.trim(),
            'comments.$.sentiment': resolved.sentiment,
            'comments.$.sentimentScore': resolved.sentimentScore
        };

        if (author !== undefined) {
            updateFields['comments.$.author'] =
                typeof author === 'string' && author.trim() ? author.trim() : 'Аноним';
        }
        if (likes !== undefined) {
            updateFields['comments.$.likes'] = Math.max(0, Number(likes) || 0);
        }

        const updatedPost = await Post.findOneAndUpdate(
            { _id: req.params.id, 'comments._id': req.params.commentId },
            { $set: updateFields },
            { new: true, runValidators: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: 'Пост или комментарий не найден' });
        }

        const serializedPost = updatedPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        releaseCommentLock(serializedPost.id, req.params.commentId);
        const log = await recordActivity({
            action: 'comment_update',
            entityType: 'comment',
            postId: serializedPost.id,
            commentId: req.params.commentId,
            req,
            summary: `Админ ${actorEmail} отредактировал комментарий #${req.params.commentId} к посту #${serializedPost.id}`,
            preview: text.trim()
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(200).json({
            message: 'Комментарий во вложенном массиве обновлен',
            post: updatedPost
        });
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.updateCommentLikes = async (req, res, next) => {
    try {
        const { likes, delta } = req.body || {};
        let updateOperation;

        if (likes !== undefined) {
            updateOperation = {
                $set: { 'comments.$.likes': Math.max(0, Number(likes) || 0) }
            };
        } else {
            const step = Number(delta);
            updateOperation = {
                $inc: { 'comments.$.likes': Number.isFinite(step) && step !== 0 ? step : 1 }
            };
        }

        const updatedPost = await Post.findOneAndUpdate(
            { _id: req.params.id, 'comments._id': req.params.commentId },
            updateOperation,
            { new: true, runValidators: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: 'Пост или комментарий не найден' });
        }

        const serializedPost = updatedPost.toJSON();
        const targetComment = serializedPost.comments.find(
            (c) => String(c._id) === String(req.params.commentId)
        );
        const actorEmail = req.user?.email || 'admin';
        const log = await recordActivity({
            action: 'comment_likes',
            entityType: 'comment',
            postId: serializedPost.id,
            commentId: req.params.commentId,
            req,
            summary: `Админ ${actorEmail} обновил лайки комментария #${req.params.commentId} в посте #${serializedPost.id}`,
            preview: targetComment?.text || ''
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(200).json({
            message: 'Количество лайков комментария обновлено',
            post: updatedPost
        });
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};

exports.deleteComment = async (req, res, next) => {
    try {
        const updatedPost = await Post.findOneAndUpdate(
            { _id: req.params.id, 'comments._id': req.params.commentId },
            { $pull: { comments: { _id: req.params.commentId } } },
            { new: true }
        );

        if (!updatedPost) {
            return res.status(404).json({ error: 'Пост или комментарий не найден' });
        }

        const serializedPost = updatedPost.toJSON();
        const actorEmail = req.user?.email || 'admin';
        releaseCommentLock(serializedPost.id, req.params.commentId);
        const log = await recordActivity({
            action: 'comment_delete',
            entityType: 'comment',
            postId: serializedPost.id,
            commentId: req.params.commentId,
            req,
            summary: `Админ ${actorEmail} удалил комментарий #${req.params.commentId} в посте #${serializedPost.id}`,
            preview: serializedPost.text
        });
        emitPostChanged({
            action: 'update',
            post: serializedPost,
            postId: serializedPost.id,
            log
        });

        res.status(200).json({
            message: 'Комментарий удален из вложенного массива',
            post: updatedPost
        });
    } catch (error) {
        handleMongooseError(error, res, next);
    }
};
