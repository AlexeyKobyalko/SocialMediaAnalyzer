import { useMemo } from 'react';
import { buildPlatformBarData, buildTimelineData } from '../../utils/postAnalytics';

function AnalyticsCharts({ posts }) {
  const barData = useMemo(() => buildPlatformBarData(posts), [posts]);

  const maxBarTotal = useMemo(() => {
    const max = Math.max(...barData.map((d) => d.total), 1);
    return Math.max(max, 4);
  }, [barData]);

  const lineData = useMemo(() => buildTimelineData(posts, 6), [posts]);

  const maxMetric = useMemo(() => {
    let max = 100;
    lineData.forEach((d) => {
      if (d.views > max) max = d.views;
      if (d.likes > max) max = d.likes;
    });
    return max;
  }, [lineData]);

  const chartWidth = 360;
  const chartHeight = 150;
  const paddingX = 35;
  const paddingY = 25;

  const pointsViews = useMemo(() => {
    if (lineData.length < 2) return '';
    return lineData
      .map((d, i) => {
        const x = paddingX + (i / (lineData.length - 1)) * (chartWidth - paddingX * 2);
        const y = chartHeight - paddingY - (d.views / maxMetric) * (chartHeight - paddingY * 2);
        return `${x},${y}`;
      })
      .join(' ');
  }, [lineData, maxMetric]);

  const pointsLikes = useMemo(() => {
    if (lineData.length < 2) return '';
    return lineData
      .map((d, i) => {
        const x = paddingX + (i / (lineData.length - 1)) * (chartWidth - paddingX * 2);
        const y = chartHeight - paddingY - (d.likes / maxMetric) * (chartHeight - paddingY * 2);
        return `${x},${y}`;
      })
      .join(' ');
  }, [lineData, maxMetric]);

  return (
    <section aria-labelledby="charts-heading">
      <h2 id="charts-heading" className="sr-only">
        Графики аналитики
      </h2>
      <div className="charts-split-grid">
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <h3 className="chart-title">Тональность публикаций</h3>
              <span className="chart-subtitle">Распределение по платформам</span>
            </div>
            <div className="chart-legend">
              <span className="legend-tag tag-pos">● Позитив</span>
              <span className="legend-tag tag-neu">● Нейтрал</span>
              <span className="legend-tag tag-neg">● Негатив</span>
            </div>
          </div>

          <div
            className="stacked-bars-container"
            role="img"
            aria-label="Столбчатая диаграмма распределения тональности по платформам"
          >
            {barData.map((item) => {
              const posH = (item.positive / maxBarTotal) * 100;
              const neuH = (item.neutral / maxBarTotal) * 100;
              const negH = (item.negative / maxBarTotal) * 100;

              return (
                <div key={item.platform} className="bar-column">
                  <div className="bar-track">
                    <div
                      className="bar-segment seg-neg"
                      style={{ height: `${negH}%` }}
                      title={`${item.platform} — Негатив: ${item.negative}`}
                    />
                    <div
                      className="bar-segment seg-neu"
                      style={{ height: `${neuH}%` }}
                      title={`${item.platform} — Нейтрал: ${item.neutral}`}
                    />
                    <div
                      className="bar-segment seg-pos"
                      style={{ height: `${posH}%` }}
                      title={`${item.platform} — Позитив: ${item.positive}`}
                    />
                  </div>
                  <span className="bar-label">{item.platform.slice(0, 4)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <h3 className="chart-title">Динамика метрик</h3>
              <span className="chart-subtitle">Суммарный охват за период</span>
            </div>
            <div className="chart-legend">
              <span className="legend-tag tag-views">● Просмотры</span>
              <span className="legend-tag tag-likes">● Лайки</span>
            </div>
          </div>

          <div className="svg-line-container">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="line-chart-svg"
              role="img"
              aria-label="Линейный график динамики просмотров и лайков"
            >
              <line
                x1={paddingX}
                y1={chartHeight - paddingY}
                x2={chartWidth - paddingX}
                y2={chartHeight - paddingY}
                stroke="var(--chart-grid)"
                strokeWidth="1"
              />
              <line
                x1={paddingX}
                y1={chartHeight / 2}
                x2={chartWidth - paddingX}
                y2={chartHeight / 2}
                stroke="var(--chart-grid)"
                strokeDasharray="4 4"
              />

              {pointsViews && (
                <polyline
                  fill="none"
                  stroke="var(--chart-stroke-views)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pointsViews}
                />
              )}

              {pointsLikes && (
                <polyline
                  fill="none"
                  stroke="var(--chart-stroke-likes)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pointsLikes}
                />
              )}

              {lineData.map((d, i) => {
                const x =
                  lineData.length === 1
                    ? chartWidth / 2
                    : paddingX + (i / (lineData.length - 1)) * (chartWidth - paddingX * 2);
                const yViews =
                  chartHeight - paddingY - (d.views / maxMetric) * (chartHeight - paddingY * 2);
                const yLikes =
                  chartHeight - paddingY - (d.likes / maxMetric) * (chartHeight - paddingY * 2);

                return (
                  <g key={d.date}>
                    <circle
                      cx={x}
                      cy={yViews}
                      r="4"
                      fill="var(--chart-stroke-views)"
                      stroke="var(--bg-surface)"
                      strokeWidth="2"
                    >
                      <title>{`${d.date}: ${d.views} просмотров`}</title>
                    </circle>
                    <circle
                      cx={x}
                      cy={yLikes}
                      r="4"
                      fill="var(--chart-stroke-likes)"
                      stroke="var(--bg-surface)"
                      strokeWidth="2"
                    >
                      <title>{`${d.date}: ${d.likes} лайков`}</title>
                    </circle>
                    <text
                      x={x}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fill="var(--text-dim)"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {d.date}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

export default AnalyticsCharts;
