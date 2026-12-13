import Button from '../ui/Button';
import Icon from '../ui/Icon';

function TagCloud({ tags = [], activeTag = '', onSelectTag }) {
  if (!tags.length) {
    return null;
  }

  return (
    <section className="panel-card" aria-labelledby="tag-cloud-heading">
      <div className="panel-header">
        <div>
          <h2 id="tag-cloud-heading">Облако тегов</h2>
          <span className="chart-subtitle">Нажмите на тег, чтобы отфильтровать ленту публикаций</span>
        </div>
        {activeTag && (
          <Button variant="ghost" size="sm" onClick={() => onSelectTag('')}>
            Сбросить #{activeTag}
          </Button>
        )}
      </div>

      <div className="tag-cloud-list" role="group" aria-label="Фильтр по тегам">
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
    </section>
  );
}

export default TagCloud;
