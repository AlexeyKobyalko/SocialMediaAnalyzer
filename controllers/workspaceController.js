const UserWorkspace = require('../models/UserWorkspace');

const MAX_PRESETS = 20;

async function getOrCreateWorkspace(userId) {
    let workspace = await UserWorkspace.findOne({ userId });
    if (!workspace) {
        workspace = await UserWorkspace.create({
            userId,
            bookmarks: [],
            filterPresets: []
        });
    }
    return workspace;
}

exports.getWorkspace = async (req, res, next) => {
    try {
        const workspace = await getOrCreateWorkspace(req.user.id);
        const serialized = workspace.toJSON();
        res.status(200).json({
            bookmarks: serialized.bookmarks || [],
            filterPresets: serialized.filterPresets || []
        });
    } catch (error) {
        next(error);
    }
};

exports.toggleBookmark = async (req, res, next) => {
    try {
        const { postId } = req.body || {};
        if (!postId || typeof postId !== 'string' || !postId.trim()) {
            return res.status(400).json({ error: "Поле 'postId' обязательно" });
        }

        const normalizedId = postId.trim();
        const workspace = await getOrCreateWorkspace(req.user.id);
        const exists = workspace.bookmarks.includes(normalizedId);

        if (exists) {
            workspace.bookmarks = workspace.bookmarks.filter((id) => id !== normalizedId);
        } else {
            workspace.bookmarks.unshift(normalizedId);
        }

        await workspace.save();
        res.status(200).json({
            bookmarked: !exists,
            bookmarks: workspace.bookmarks
        });
    } catch (error) {
        next(error);
    }
};

exports.createPreset = async (req, res, next) => {
    try {
        const {
            name,
            search = '',
            platform = 'all',
            sentiment = 'all',
            tag = '',
            sortBy = 'id'
        } = req.body || {};

        if (!name || typeof name !== 'string' || !name.trim()) {
            return res.status(400).json({ error: "Поле 'name' для пресета обязательно" });
        }

        const workspace = await getOrCreateWorkspace(req.user.id);
        if (workspace.filterPresets.length >= MAX_PRESETS) {
            return res.status(400).json({ error: `Максимум ${MAX_PRESETS} сохранённых пресетов` });
        }

        workspace.filterPresets.unshift({
            name: name.trim().slice(0, 60),
            search: typeof search === 'string' ? search.trim() : '',
            platform: typeof platform === 'string' ? platform : 'all',
            sentiment: typeof sentiment === 'string' ? sentiment : 'all',
            tag: typeof tag === 'string' ? tag.trim() : '',
            sortBy: typeof sortBy === 'string' ? sortBy : 'id'
        });

        await workspace.save();
        const serialized = workspace.toJSON();
        res.status(201).json({
            preset: serialized.filterPresets[0],
            filterPresets: serialized.filterPresets
        });
    } catch (error) {
        next(error);
    }
};

exports.deletePreset = async (req, res, next) => {
    try {
        const { presetId } = req.params;
        const workspace = await getOrCreateWorkspace(req.user.id);
        const beforeCount = workspace.filterPresets.length;

        workspace.filterPresets = workspace.filterPresets.filter(
            (preset) => String(preset._id) !== String(presetId)
        );

        if (workspace.filterPresets.length === beforeCount) {
            return res.status(404).json({ error: 'Пресет не найден' });
        }

        await workspace.save();
        const serialized = workspace.toJSON();
        res.status(200).json({
            message: 'Пресет удалён',
            filterPresets: serialized.filterPresets
        });
    } catch (error) {
        next(error);
    }
};
