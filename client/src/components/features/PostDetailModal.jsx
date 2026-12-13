import { calculateER } from '../../utils/postAnalytics';
import { formatDate, formatPercent, formatScore, getSentimentLabel } from '../../utils/formatters';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import CommentSection from './CommentSection';

function PostDetailModal({
  post,
  onClose,
  currentUser,
  editState,
  socket,
  onAddComment,
  onUpdateComment,
  onLikeComment,
  onDeleteComment,
}) {
  if (!post) return null;

  const er = calculateER(post);

  return (
    <Modal
      isOpen={Boolean(post)}
      onClose={onClose}
      title={`Публикация · ${post.platform}`}
      titleId="post-detail-modal-title"
    >
      <div className="dashboard-stack">
        <div className="post-card-badges">
          <Badge variant="platform">{post.platform}</Badge>
          <Badge variant={`sentiment-${post.sentiment}`}>
            {getSentimentLabel(post.sentiment)} ({formatScore(post.sentimentScore)})
          </Badge>
          <Badge variant="er">ER {formatPercent(er)}</Badge>
        </div>

        <p className="post-card-text">{post.text}</p>

        <div className="post-meta-row">
          <span>
            Лайки: <strong>{post.likes || 0}</strong> · Просмотры:{' '}
            <strong>{post.views || 0}</strong>
          </span>
          {post.createdAt && <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>}
        </div>

        <CommentSection
          post={post}
          currentUser={currentUser}
          editState={editState}
          socket={socket}
          onAddComment={onAddComment}
          onUpdateComment={onUpdateComment}
          onLikeComment={onLikeComment}
          onDeleteComment={onDeleteComment}
        />
      </div>
    </Modal>
  );
}

export default PostDetailModal;
