import { formatPercent } from '../../utils/formatters';

function StatsOverview({ stats }) {
  return (
    <section aria-labelledby="stats-heading">
      <h2 id="stats-heading" className="sr-only">
        Ключевые показатели
      </h2>
      <div className="stats-grid">
        <div className="stat-card stat-card-lime">
          <div className="stat-card-top">
            <span className="stat-card-label">Всего публикаций</span>
            <span className="stat-pill-badge">MongoDB</span>
          </div>
          <div className="stat-card-value">{stats.total}</div>
          <div className="stat-card-sub">
            Позитив: {stats.bySentiment.positive} · Нейтрал: {stats.bySentiment.neutral}
          </div>
        </div>

        <div className="stat-card stat-card-emerald">
          <div className="stat-card-top">
            <span className="stat-card-label">Охват и реакции</span>
            <span className="stat-pill-badge">Reach</span>
          </div>
          <div className="stat-card-value">{stats.totalLikes.toLocaleString('ru-RU')}</div>
          <div className="stat-card-sub">
            Лайков · {stats.totalViews.toLocaleString('ru-RU')} просмотров
          </div>
        </div>

        <div className="stat-card stat-card-indigo">
          <div className="stat-card-top">
            <span className="stat-card-label">Средний ER</span>
            <span className="stat-pill-badge">Engagement</span>
          </div>
          <div className="stat-card-value">{formatPercent(stats.averageER)}</div>
          <div className="stat-card-sub">
            (Лайки + {stats.totalComments} комм.) / Просмотры
          </div>
        </div>

        <div className="stat-card stat-card-pink">
          <div className="stat-card-top">
            <span className="stat-card-label">Негатив / Риски</span>
            <span className="stat-pill-badge">Alerts</span>
          </div>
          <div className="stat-card-value">{stats.bySentiment.negative}</div>
          <div className="stat-card-sub">Требуют внимания модератора</div>
        </div>
      </div>
    </section>
  );
}

export default StatsOverview;
