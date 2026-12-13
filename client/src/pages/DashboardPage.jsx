import { useMemo } from 'react';
import { calculateStats, buildTagCloud } from '../utils/postAnalytics';
import { filterPosts, sortPosts } from '../utils/postFilters';
import StatsOverview from '../components/features/StatsOverview';
import AnalyticsCharts from '../components/features/AnalyticsCharts';
import TagCloud from '../components/features/TagCloud';
import PostForm from '../components/features/PostForm';
import PostFilters from '../components/features/PostFilters';
import PostCard from '../components/features/PostCard';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';

function DashboardPage({
  posts,
  loading,
  error,
  onRetry,
  currentUser,
  editState,
  editingPost,
  onSubmitPost,
  onStartEditPost,
  onCancelEditPost,
  onPostTyping,
  onDeletePost,
  searchInput,
  onSearchChange,
  filters,
  onFiltersChange,
  onResetFilters,
  bookmarks,
  onToggleBookmark,
  filterPresets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onOpenDetail,
}) {
  const isAdmin = currentUser?.role === 'admin';

  const stats = useMemo(() => calculateStats(posts), [posts]);
  const tagCloud = useMemo(() => buildTagCloud(posts, 16), [posts]);

  const visiblePosts = useMemo(() => {
    const filtered = filterPosts(posts, filters);
    return sortPosts(filtered, filters.sortBy);
  }, [posts, filters]);

  const handleSelectTag = (nextTag) => {
    onFiltersChange({ ...filters, tag: nextTag });
  };

  return (
    <div className="dashboard-stack">
      <section className="page-hero">
        <span className="brand-tag">Live Analytics</span>
        <h1 className="page-title">Обзор публикаций и тональности</h1>
        <p className="page-subtitle">
          Анализируйте охват, индекс вовлечённости (ER), распределение тональности по платформам
          и ключевые темы в режиме реального времени.
        </p>
      </section>

      <StatsOverview stats={stats} />
      <AnalyticsCharts posts={posts} />
      <TagCloud tags={tagCloud} activeTag={filters.tag} onSelectTag={handleSelectTag} />

      {isAdmin && (
        <PostForm
          editingPost={editingPost}
          onSubmit={onSubmitPost}
          onCancel={onCancelEditPost}
          onEditingTextTyping={onPostTyping}
        />
      )}

      <PostFilters
        filters={filters}
        searchInput={searchInput}
        onSearchChange={onSearchChange}
        onChange={onFiltersChange}
        presets={filterPresets}
        onSavePreset={onSavePreset}
        onApplyPreset={onApplyPreset}
        onDeletePreset={onDeletePreset}
        onReset={onResetFilters}
      />

      <section aria-labelledby="feed-heading">
        <div className="panel-header">
          <h2 id="feed-heading">Лента публикаций ({visiblePosts.length})</h2>
        </div>

        {loading && (
          <div className="state-panel" role="status" aria-live="polite">
            <div className="pulse-loader" />
            <span>Синхронизация публикаций с MongoDB...</span>
          </div>
        )}

        {error && !loading && (
          <EmptyState
            title="Ошибка загрузки"
            description={error}
            action={
              <Button variant="primary" onClick={onRetry}>
                Повторить запрос
              </Button>
            }
          />
        )}

        {!loading && !error && visiblePosts.length === 0 && (
          <EmptyState
            title="Публикаций не найдено"
            description="Попробуйте изменить поисковый запрос, выбранный тег или параметры фильтрации."
            action={
              <Button variant="ghost" onClick={onResetFilters}>
                Сбросить фильтры
              </Button>
            }
          />
        )}

        {!loading && !error && visiblePosts.length > 0 && (
          <div className="posts-grid">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                isBookmarked={bookmarks.includes(post.id)}
                activeTag={filters.tag}
                postLock={currentUser ? editState?.posts?.[post.id] : null}
                onToggleBookmark={onToggleBookmark}
                onSelectTag={handleSelectTag}
                onOpenDetail={onOpenDetail}
                onEdit={onStartEditPost}
                onDelete={onDeletePost}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default DashboardPage;
