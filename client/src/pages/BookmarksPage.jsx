import { useMemo, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { filterPosts, sortPosts } from '../utils/postFilters';
import { useLocalStorage } from '../hooks/useLocalStorage';
import PostCard from '../components/features/PostCard';
import ExportActions from '../components/features/ExportActions';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import Icon from '../components/ui/Icon';

function BookmarksPage({
  posts,
  currentUser,
  bookmarks,
  filterPresets,
  editState,
  onToggleBookmark,
  onApplyPreset,
  onDeletePreset,
  onOpenDetail,
  onStartEditPost,
  onDeletePost,
  onNotify,
}) {
  const navigate = useNavigate();
  const bookmarksSectionRef = useRef(null);
  const [pageSize, setPageSize] = useLocalStorage('sma_page_size', 12, 0);
  const [page, setPage] = useState(1);

  const bookmarkedPosts = useMemo(() => {
    const filtered = filterPosts(posts, {}, { onlyBookmarked: true, bookmarks });
    return sortPosts(filtered, 'id');
  }, [posts, bookmarks]);

  const totalPages = Math.max(1, Math.ceil(bookmarkedPosts.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedBookmarks = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return bookmarkedPosts.slice(startIndex, startIndex + pageSize);
  }, [bookmarkedPosts, currentPage, pageSize]);

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    bookmarksSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageSizeChange = (nextSize) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const handleApplyAndGo = (preset) => {
    onApplyPreset(preset);
    navigate('/');
  };

  return (
    <div className="dashboard-stack">
      <section className="page-hero">
        <span className="brand-tag">Personal Workspace</span>
        <h1 className="page-title">Отслеживаемые посты и пресеты</h1>
        <p className="page-subtitle">
          {currentUser
            ? `Синхронизировано с аккаунтом ${currentUser.email} в MongoDB.`
            : 'Гостевой режим: закладки и пресеты сохраняются локально в localStorage браузера.'}
        </p>
      </section>

      <section className="panel-card" aria-labelledby="saved-presets-heading">
        <div className="panel-header">
          <h2 id="saved-presets-heading">Сохранённые пресеты фильтров ({filterPresets.length})</h2>
        </div>

        {filterPresets.length === 0 ? (
          <p className="page-subtitle">
            Пока нет сохранённых пресетов. Настройте фильтры на главной странице и сохраните их для быстрого доступа.
          </p>
        ) : (
          <div className="presets-chips">
            {filterPresets.map((preset) => (
              <div key={preset.id} className="preset-chip">
                <button
                  type="button"
                  className="preset-chip-apply"
                  onClick={() => handleApplyAndGo(preset)}
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  className="preset-chip-remove"
                  aria-label={`Удалить пресет ${preset.name}`}
                  onClick={() => onDeletePreset(preset.id)}
                >
                  <Icon name="close" size="sm" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section ref={bookmarksSectionRef} aria-labelledby="bookmarked-posts-heading">
        <div className="panel-header">
          <h2 id="bookmarked-posts-heading">Закладки ({bookmarkedPosts.length})</h2>
          <div className="panel-header-actions">
            <ExportActions
              params={{
                ids: bookmarkedPosts.map((post) => post.id).join(','),
                sortBy: 'id',
              }}
              count={bookmarkedPosts.length}
              scope="bookmarks"
              onNotify={onNotify}
            />
          </div>
        </div>

        {bookmarkedPosts.length === 0 ? (
          <EmptyState
            title="Список отслеживаемых пуст"
            description="Нажмите на иконку закладки на любой публикации, чтобы вернутьcя к ней позже."
            action={
              <Link to="/" className="btn btn-primary">
                Перейти к ленте публикаций
              </Link>
            }
          />
        ) : (
          <>
            <div className="posts-grid">
              {paginatedBookmarks.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUser={currentUser}
                  isBookmarked
                  postLock={currentUser ? editState?.posts?.[post.id] : null}
                  onToggleBookmark={onToggleBookmark}
                  onOpenDetail={onOpenDetail}
                  onEdit={(target) => {
                    onStartEditPost(target);
                    navigate('/');
                  }}
                  onDelete={onDeletePost}
                />
              ))}
            </div>

            <Pagination
              currentPage={currentPage}
              totalItems={bookmarkedPosts.length}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              ariaLabel="Навигация по отслеживаемым публикациям"
            />
          </>
        )}
      </section>
    </div>
  );
}

export default BookmarksPage;
