const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: [
            'post_create',
            'post_update',
            'post_delete',
            'posts_simulated_clear',
            'comment_create',
            'comment_update',
            'comment_likes',
            'comment_delete',
            'user_update',
            'user_delete'
        ]
    },
    entityType: {
        type: String,
        required: true,
        enum: ['post', 'comment', 'user']
    },
    postId: {
        type: String,
        default: null
    },
    commentId: {
        type: String,
        default: null
    },
    targetUserId: {
        type: Number,
        default: null
    },
    actorId: {
        type: Number,
        required: true
    },
    actorEmail: {
        type: String,
        required: true
    },
    summary: {
        type: String,
        required: true
    },
    preview: {
        type: String,
        default: ''
    }
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            ret.id = ret._id.toString();
            return ret;
        }
    }
});

module.exports = mongoose.model('ActivityLog', activityLogSchema);
