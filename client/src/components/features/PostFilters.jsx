import { useState } from 'react';
import { PLATFORMS, SENTIMENTS } from '../../data/initialPosts';
import { getSentimentLabel } from '../../utils/formatters';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

function PostFilters({
  filters,
  searchInput,
  onSearchChange,
  onChange,
  presets = [],
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onReset,
}) {
  const [presetName, setPresetName] = useState('');

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    onChange({ ...filters, [name]: value });
  };

  const handleSaveSubmit = async (event) => {
    event.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed || !onSavePreset) return;

    const saved = await onSavePreset({
      name: trimmed,
      search: searchInput,
      platform: filters.platform,
      sentiment: filters.sentiment,
      tag: filters.tag || '',
      sortBy: filters.sortBy,
    });

    if (saved !== false) {
      setPresetName('');
    }
  };

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    filters.platform !== 'all' ||
    filters.sentiment !== 'all' ||
    Boolean(filters.tag) ||
    filters.sortBy !== 'id';

  return (
    <section className="panel-card" aria-labelledby="filters-heading">
      <div className="panel-header">
        <h2 id="filters-heading">Поиск и фильтрация</h2>
        {hasActiveFilters && onReset && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Сбросить фильтры
          </Button>
        )}
      </div>

      <div className="search-row">
        <label htmlFor="posts-search-input" className="sr-only">
          Поиск по тексту публикаций
        </label>
        <Icon name="search" className="search-icon" />
        <input
          id="posts-search-input"
          type="search"
          className="field-control"
          placeholder="Поиск публикаций на сервере..."
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="filters-grid">
        <div className="field-group">
          <label htmlFor="filter-platform">Платформа</label>
          <select
            id="filter-platform"
            name="platform"
            className="field-control"
            value={filters.platform}
            onChange={handleFieldChange}
          >
            <option value="all">Все платформы</option>
            {PLATFORMS.map((platform) => (
              <option key={platform} value={platform}>
                {platform}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-sentiment">Тональность</label>
          <select
            id="filter-sentiment"
            name="sentiment"
            className="field-control"
            value={filters.sentiment}
            onChange={handleFieldChange}
          >
            <option value="all">Любая тональность</option>
            {SENTIMENTS.map((sentiment) => (
              <option key={sentiment} value={sentiment}>
                {getSentimentLabel(sentiment)}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-sort">Сортировка</label>
          <select
            id="filter-sort"
            name="sortBy"
            className="field-control"
            value={filters.sortBy}
            onChange={handleFieldChange}
          >
            <option value="id">Сначала новые</option>
            <option value="er">По вовлечённости (ER)</option>
            <option value="likes">По лайкам</option>
            <option value="views">По просмотрам</option>
          </select>
        </div>
      </div>

      {onSavePreset && (
        <div className="presets-toolbar">
          <form className="preset-save-form" onSubmit={handleSaveSubmit}>
            <label htmlFor="preset-name-input" className="sr-only">
              Название пресета фильтров
            </label>
            <input
              id="preset-name-input"
              type="text"
              className="field-control"
              placeholder="Сохранить текущие фильтры как пресет..."
              maxLength={60}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
            />
            <Button type="submit" variant="ghost" size="sm" disabled={!presetName.trim()}>
              <Icon name="filter" size="sm" />
              Сохранить пресет
            </Button>
          </form>

          {presets.length > 0 && (
            <div className="presets-chips" role="list" aria-label="Сохранённые пресеты фильтров">
              {presets.map((preset) => (
                <div key={preset.id} className="preset-chip" role="listitem">
                  <button
                    type="button"
                    className="preset-chip-apply"
                    onClick={() => onApplyPreset?.(preset)}
                  >
                    {preset.name}
                  </button>
                  {onDeletePreset && (
                    <button
                      type="button"
                      className="preset-chip-remove"
                      aria-label={`Удалить пресет ${preset.name}`}
                      onClick={() => onDeletePreset(preset.id)}
                    >
                      <Icon name="close" size="sm" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default PostFilters;
