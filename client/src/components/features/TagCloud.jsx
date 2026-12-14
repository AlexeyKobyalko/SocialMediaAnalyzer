import { useLocalStorage } from '../../hooks/useLocalStorage';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

function TagCloud({ tags = [], activeTag = '', onSelectTag }) {
  const [isOpen, setIsOpen] = useLocalStorage('sma_tag_cloud_open', false, 0);

  if (!tags.length) {
    return null;
  }

  return (
    <section
      className={`panel-card tag-cloud-card${isOpen ? ' is-open' : ' is-collapsed'}`}
      aria-labelledby="tag-cloud-heading"
    >
      <div className="tag-cloud-header">
        <h2 id="tag-cloud-heading" className="tag-cloud-heading">
          <button
            type="button"
            className="tag-cloud-toggle"
            aria-expanded={isOpen}
            aria-controls="tag-cloud-content"
            onClick={() => setIsOpen((prev) => !prev)}
          >
            <span className="tag-cloud-title-group">
              <span className="tag-cloud-title-row">
                <Icon name="tag" size="sm" />
                <span>Облако тегов</span>
                <span className="nav-count">{tags.length}</span>
                {activeTag && (
                  <span className="pill-badge badge-er">#{activeTag}</span>
                )}
              </span>
              <span className="chart-subtitle">
                {isOpen
                  ? 'Нажмите на тег, чтобы отфильтровать ленту публикаций'
                  : 'Нажмите, чтобы развернуть фильтр по тегам'}
              </span>
            </span>
            <Icon
              name="chevron-down"
              className={`tag-cloud-chevron${isOpen ? ' is-rotated' : ''}`}
            />
          </button>
        </h2>

        {activeTag && (
          <Button variant="ghost" size="sm" onClick={() => onSelectTag('')}>
            Сбросить #{activeTag}
          </Button>
        )}
      </div>

      {isOpen && (
        <div
          id="tag-cloud-content"
          className="tag-cloud-list"
          role="group"
          aria-label="Фильтр по тегам"
        >
          {tags.map((item) => {
            const isActive = activeTag.toLowerCase() === item.tag.toLowerCase();
            return (
              <button
                key={item.tag}
                type="button"
                className={`tag-cloud-chip${isActive ? ' is-active' : ''}`}
                style={{ fontSize: `${item.weight}rem` }}
                aria-pressed={isActive}
                onClick={() => onSelectTag(isActive ? '' : item.tag)}
              >
                <Icon name="tag" size="sm" />
                <span>#{item.tag}</span>
                <span className="tag-cloud-count">{item.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default TagCloud;
