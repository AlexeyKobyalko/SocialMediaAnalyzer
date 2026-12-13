const mongoose = require('mongoose');

const filterPresetSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 60
    },
    search: {
        type: String,
        default: ''
    },
    platform: {
        type: String,
        default: 'all'
    },
    sentiment: {
        type: String,
        default: 'all'
    },
    tag: {
        type: String,
        default: ''
    },
    sortBy: {
        type: String,
        default: 'id'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const userWorkspaceSchema = new mongoose.Schema({
    userId: {
        type: Number,
        required: true,
        unique: true,
        index: true
    },
    bookmarks: {
        type: [String],
        default: []
    },
    filterPresets: {
        type: [filterPresetSchema],
        default: []
    }
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            ret.id = ret._id.toString();
            ret.filterPresets = (ret.filterPresets || []).map((preset) => ({
                ...preset,
                id: preset._id ? preset._id.toString() : preset.id
            }));
            return ret;
        }
    }
});

module.exports = mongoose.model('UserWorkspace', userWorkspaceSchema);
