const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true,
        enum: [
            'post_create',
            'post_update',
            'post_delete',
            'comment_create',
            'comment_update',
            'comment_likes',
            'comment_delete'
        ]
    },
    entityType: {
        type: String,
        required: true,
        enum: ['post', 'comment']
    },
    postId: {
        type: String,
        required: true
    },
    commentId: {
        type: String,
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
