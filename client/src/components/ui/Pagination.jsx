import Button from './Button';
import { buildPageTokens } from '../../utils/pagination';

const DEFAULT_PAGE_SIZES = [12, 24, 48];

function Pagination({
  currentPage = 1,
  totalItems = 0,
  pageSize = 12,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  onPageChange,
  onPageSizeChange,
  ariaLabel = 'Навигация по страницам',
}) {
  const minOption = Math.min(...pageSizeOptions);
  if (totalItems <= minOption) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const tokens = buildPageTokens(safePage, totalPages);

  return (
    <nav className="pagination-bar" aria-label={ariaLabel}>
      <div className="pagination-summary">
        <span>
          Показано <strong>{startItem}–{endItem}</strong> из <strong>{totalItems}</strong>
        </span>

        {onPageSizeChange && (
          <label className="pagination-size-label">
            <span>На странице:</span>
            <select
              className="field-control pagination-size-select"
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              aria-label="Количество публикаций на странице"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="pagination-controls">
          <Button
            variant="ghost"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(safePage - 1)}
            aria-label="Предыдущая страница"
          >
            ← Назад
          </Button>

          <div className="pagination-pages">
            {tokens.map((token) => {
              if (typeof token === 'string') {
                return (
                  <span key={token} className="pagination-ellipsis" aria-hidden="true">
                    …
                  </span>
                );
              }
              const isActive = token === safePage;
              return (
                <button
                  key={token}
                  type="button"
                  className={`pagination-page-btn${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={`Страница ${token}`}
                  onClick={() => onPageChange?.(token)}
                >
                  {token}
                </button>
              );
            })}
          </div>

          <Button
            variant="ghost"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange?.(safePage + 1)}
            aria-label="Следующая страница"
          >
            Вперёд →
          </Button>
        </div>
      )}
    </nav>
  );
}

export default Pagination;
