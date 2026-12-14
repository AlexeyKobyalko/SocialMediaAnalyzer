import { memo } from 'react';
import { calculateER } from '../../utils/postAnalytics';
import { formatDate, formatPercent, formatScore, getSentimentLabel } from '../../utils/formatters';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

function PostCard({
  post,
  currentUser,
  isBookmarked = false,
  activeTag = '',
  postLock = null,
  onToggleBookmark,
  onSelectTag,
  onOpenDetail,
  onEdit,
  onDelete,
}) {
  const isAdmin = currentUser?.role === 'admin';
  const commentsCount = Array.isArray(post.comments) ? post.comments.length : 0;
  const er = calculateER(post);
  const isLockedByOther = Boolean(postLock && currentUser?.id !== postLock.adminId);

  return (
    <article
      className={`post-card sentiment-${post.sentiment}`}
      itemScope
      itemType="https://schema.org/SocialMediaPosting"
    >
      <div className="post-card-header">
        <div className="post-card-badges">
          <Badge variant="platform" itemProp="publisher">
            {post.platform}
          </Badge>
          <Badge variant={`sentiment-${post.sentiment}`}>
            {getSentimentLabel(post.sentiment)}
            {typeof post.sentimentScore === 'number' && post.sentimentScore !== 0
              ? ` ${formatScore(post.sentimentScore)}`
              : ''}
          </Badge>
          <Badge variant="er" title="Engagement Rate = (Лайки + Комментарии) / Просмотры">
            ER {formatPercent(er)}
          </Badge>
          {post.source === 'simulator' && (
            <Badge variant="source" title="Сгенерировано скриптом симуляции">
              Simulator
            </Badge>
          )}
          {post.source === 'external' && (
            <Badge variant="source" title="Получено через внешний вебхук">
              API
            </Badge>
          )}
        </div>

        <button
          type="button"
          className={`bookmark-btn${isBookmarked ? ' is-active' : ''}`}
          aria-pressed={isBookmarked}
          aria-label={isBookmarked ? 'Убрать из отслеживаемых' : 'Добавить в отслеживаемые'}
          title={isBookmarked ? 'Убрать из отслеживаемых' : 'Отслеживать пост'}
          onClick={() => onToggleBookmark?.(post.id)}
        >
          <Icon name={isBookmarked ? 'bookmark-filled' : 'bookmark'} size="sm" />
        </button>
      </div>

      {postLock && (
        <div className="realtime-edit-banner">
          <span>Редактирует {postLock.adminEmail}</span>
          {postLock.isTyping && (
            <span className="typing-badge">
              typing<span className="typing-dots">...</span>
            </span>
          )}
        </div>
      )}

      <p className="post-card-text" itemProp="articleBody">
        {post.text}
      </p>

      {Array.isArray(post.tags) && post.tags.length > 0 && (
        <div className="post-tags-list" itemProp="keywords">
          {post.tags.map((tag) => {
            const isTagActive = activeTag.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                className={`post-tag-chip${isTagActive ? ' is-active' : ''}`}
                onClick={() => onSelectTag?.(isTagActive ? '' : tag)}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}

      <div className="post-meta-row">
        <div className="post-metrics">
          <span
            className="post-metric-item"
            itemProp="interactionStatistic"
            itemScope
            itemType="https://schema.org/InteractionCounter"
          >
            <meta itemProp="interactionType" content="https://schema.org/LikeAction" />
            <Icon name="heart" size="sm" />
            <span itemProp="userInteractionCount">{post.likes || 0}</span>
          </span>

          <span className="post-metric-item">
            <Icon name="eye" size="sm" />
            <span>{post.views || 0}</span>
          </span>

          <span className="post-metric-item">
            <Icon name="comment" size="sm" />
            <span>{commentsCount}</span>
          </span>
        </div>

        {post.createdAt && (
          <time dateTime={post.createdAt} itemProp="datePublished">
            {formatDate(post.createdAt)}
          </time>
        )}
      </div>

      <div className="post-card-actions">
        <Button variant="ghost" size="sm" onClick={() => onOpenDetail?.(post)}>
          Подробнее ({commentsCount})
        </Button>

        {isAdmin && (
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={isLockedByOther}
              onClick={() => onEdit?.(post)}
            >
              <Icon name="edit" size="sm" />
              {isLockedByOther ? `Занято: ${postLock.adminEmail}` : 'Редактировать'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isLockedByOther}
              onClick={() => onDelete?.(post.id)}
            >
              <Icon name="trash" size="sm" />
              Удалить
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

export default memo(PostCard);
