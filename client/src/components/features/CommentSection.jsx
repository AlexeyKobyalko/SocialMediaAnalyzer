import { useState, useRef, useEffect } from 'react';
import { SENTIMENTS } from '../../data/initialPosts';
import { getSentimentLabel } from '../../utils/formatters';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Icon from '../ui/Icon';

const EMPTY_DRAFT = {
  author: '',
  text: '',
  sentiment: 'auto',
  likes: 0,
};

function CommentSection({
  post,
  currentUser,
  editState,
  socket,
  onAddComment,
  onUpdateComment,
  onLikeComment,
  onDeleteComment,
}) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [editingComment, setEditingComment] = useState(null);

  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const isAdmin = currentUser?.role === 'admin';
  const comments = post.comments || [];

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const stopTyping = (target = editingComment) => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current && target) {
      isTypingRef.current = false;
      socket?.emit('comment:edit:typing', {
        postId: post.id,
        commentId: target.commentId,
        isTyping: false,
      });
    }
  };

  const handleAddSubmit = async (event) => {
    event.preventDefault();
    const text = draft.text.trim();
    if (!text) return;

    const ok = await onAddComment(post.id, {
      author: draft.author.trim() || 'Аноним',
      text,
      sentiment: draft.sentiment,
      likes: Number(draft.likes) || 0,
    });
    if (ok !== false) {
      setDraft(EMPTY_DRAFT);
    }
  };

  const startEdit = (comment) => {
    const commentId = comment._id || comment.id;
    const lock = editState?.comments?.[`${post.id}:${commentId}`];
    if (lock && lock.adminId !== currentUser?.id) return;

    if (editingComment && editingComment.commentId !== commentId) {
      stopTyping(editingComment);
      socket?.emit('comment:edit:stop', {
        postId: post.id,
        commentId: editingComment.commentId,
      });
    }

    setEditingComment({
      commentId,
      author: comment.author || 'Аноним',
      text: comment.text || '',
      sentiment: comment.sentiment || 'neutral',
      likes: Number(comment.likes) || 0,
    });
    socket?.emit('comment:edit:start', { postId: post.id, commentId });
  };

  const cancelEdit = () => {
    if (editingComment) {
      stopTyping(editingComment);
      socket?.emit('comment:edit:stop', {
        postId: post.id,
        commentId: editingComment.commentId,
      });
    }
    setEditingComment(null);
  };

  const handleEditTextChange = (value) => {
    setEditingComment((prev) => (prev ? { ...prev, text: value } : null));
    if (!editingComment || !socket) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('comment:edit:typing', {
        postId: post.id,
        commentId: editingComment.commentId,
        isTyping: true,
      });
    }
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit('comment:edit:typing', {
        postId: post.id,
        commentId: editingComment.commentId,
        isTyping: false,
      });
    }, 1500);
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editingComment || !editingComment.text.trim()) return;

    const target = editingComment;
    stopTyping(target);

    const ok = await onUpdateComment(post.id, target.commentId, {
      author: target.author.trim() || 'Аноним',
      text: target.text.trim(),
      sentiment: target.sentiment,
      likes: Math.max(0, Number(target.likes) || 0),
    });

    if (ok !== false) {
      socket?.emit('comment:edit:stop', { postId: post.id, commentId: target.commentId });
      setEditingComment(null);
    }
  };

  return (
    <div className="comments-section">
      <h3>Комментарии ({comments.length})</h3>

      {comments.length === 0 ? (
        <p className="page-subtitle">Вложенных комментариев пока нет.</p>
      ) : (
        <div className="comments-list">
          {comments.map((comment) => {
            const commentId = comment._id || comment.id;
            const isEditing = editingComment?.commentId === commentId;
            const lock = currentUser ? editState?.comments?.[`${post.id}:${commentId}`] : null;
            const lockedByOther = Boolean(lock && currentUser?.id !== lock.adminId);

            return (
              <div
                key={commentId}
                className="comment-card"
                itemProp="comment"
                itemScope
                itemType="https://schema.org/Comment"
              >
                {lock && (
                  <div className="realtime-edit-banner">
                    <span>Редактирует {lock.adminEmail}</span>
                    {lock.isTyping && (
                      <span className="typing-badge">
                        typing<span className="typing-dots">...</span>
                      </span>
                    )}
                  </div>
                )}

                {isEditing ? (
                  <form className="comment-form" onSubmit={handleSaveEdit}>
                    <div className="comment-form-row">
                      <input
                        type="text"
                        className="field-control"
                        aria-label="Автор комментария"
                        value={editingComment.author}
                        onChange={(e) =>
                          setEditingComment((prev) => ({ ...prev, author: e.target.value }))
                        }
                        placeholder="Автор"
                      />
                      <select
                        className="field-control"
                        aria-label="Тональность комментария"
                        value={editingComment.sentiment}
                        onChange={(e) =>
                          setEditingComment((prev) => ({ ...prev, sentiment: e.target.value }))
                        }
                      >
                        <option value="auto">Авто</option>
                        {SENTIMENTS.map((s) => (
                          <option key={s} value={s}>
                            {getSentimentLabel(s)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        className="field-control"
                        aria-label="Лайки комментария"
                        min="0"
                        value={editingComment.likes}
                        onChange={(e) =>
                          setEditingComment((prev) => ({
                            ...prev,
                            likes: Number(e.target.value) || 0,
                          }))
                        }
                      />
                    </div>
                    <input
                      type="text"
                      className="field-control"
                      aria-label="Текст комментария"
                      value={editingComment.text}
                      onChange={(e) => handleEditTextChange(e.target.value)}
                      required
                    />
                    <div className="comment-actions">
                      <Button type="submit" variant="primary" size="sm">
                        Сохранить
                      </Button>
                      <Button variant="ghost" size="sm" onClick={cancelEdit}>
                        Отмена
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="comment-header">
                      <div className="comment-meta">
                        <span
                          className="comment-author"
                          itemProp="author"
                          itemScope
                          itemType="https://schema.org/Person"
                        >
                          <span itemProp="name">{comment.author || 'Аноним'}</span>
                        </span>
                        <Badge variant={`sentiment-${comment.sentiment || 'neutral'}`}>
                          {getSentimentLabel(comment.sentiment || 'neutral')}
                        </Badge>
                      </div>
                      <span className="post-metric-item">
                        <Icon name="heart" size="sm" />
                        {comment.likes || 0}
                      </span>
                    </div>

                    <p className="comment-text" itemProp="text">
                      {comment.text}
                    </p>

                    {isAdmin && (
                      <div className="comment-actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onLikeComment(post.id, commentId)}
                        >
                          +1 лайк
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={lockedByOther}
                          onClick={() => startEdit(comment)}
                        >
                          Изменить
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={lockedByOther}
                          onClick={() => onDeleteComment(post.id, commentId)}
                        >
                          Удалить
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && (
        <form className="comment-form" onSubmit={handleAddSubmit}>
          <div className="comment-form-row">
            <input
              type="text"
              className="field-control"
              aria-label="Имя автора нового комментария"
              placeholder="Автор"
              value={draft.author}
              onChange={(e) => setDraft((prev) => ({ ...prev, author: e.target.value }))}
            />
            <select
              className="field-control"
              aria-label="Тональность нового комментария"
              value={draft.sentiment}
              onChange={(e) => setDraft((prev) => ({ ...prev, sentiment: e.target.value }))}
            >
              <option value="auto">Автотональность</option>
              {SENTIMENTS.map((s) => (
                <option key={s} value={s}>
                  {getSentimentLabel(s)}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="field-control"
              aria-label="Лайки нового комментария"
              min="0"
              value={draft.likes}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, likes: Number(e.target.value) || 0 }))
              }
            />
          </div>

          <input
            type="text"
            className="field-control"
            aria-label="Текст нового комментария"
            placeholder="Добавить комментарий..."
            value={draft.text}
            onChange={(e) => setDraft((prev) => ({ ...prev, text: e.target.value }))}
            required
          />

          <div>
            <Button type="submit" variant="primary" size="sm">
              Добавить комментарий
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default CommentSection;
