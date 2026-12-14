import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import StatsOverview from './StatsOverview';
import AnalyticsCharts from './AnalyticsCharts';
import TagCloud from './TagCloud';

const POSTS = [
  {
    id: '1',
    platform: 'Telegram',
    sentiment: 'positive',
    likes: 100,
    views: 1000,
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: '2',
    platform: 'VK',
    sentiment: 'negative',
    likes: 20,
    views: 500,
    createdAt: '2026-12-11T10:00:00.000Z',
  },
];

describe('StatsOverview, AnalyticsCharts, and TagCloud', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders all 4 KPI cards including average ER', () => {
    render(
      <StatsOverview
        stats={{
          total: 2,
          bySentiment: { positive: 1, neutral: 0, negative: 1 },
          totalLikes: 120,
          totalViews: 1500,
          totalComments: 3,
          averageER: 7.25,
        }}
      />
    );

    expect(screen.getByText('Всего публикаций')).toBeInTheDocument();
    expect(screen.getByText('Средний ER')).toBeInTheDocument();
    expect(screen.getByText('7.25%')).toBeInTheDocument();
  });

  it('renders accessible sentiment and dynamics charts', () => {
    render(<AnalyticsCharts posts={POSTS} />);
    expect(
      screen.getByRole('img', { name: /распределения тональности по платформам/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /динамики просмотров и лайков/i })
    ).toBeInTheDocument();
  });

  it('starts collapsed, expands on click, selects and resets tags in TagCloud', () => {
    const onSelectTag = vi.fn();
    render(
      <TagCloud
        tags={[
          { tag: 'релиз', count: 3, weight: 1.2 },
          { tag: 'баг', count: 1, weight: 0.9 },
        ]}
        activeTag="релиз"
        onSelectTag={onSelectTag}
      />
    );

    const toggle = screen.getByRole('button', { name: /Облако тегов/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /#баг/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Сбросить #релиз/i }));
    expect(onSelectTag).toHaveBeenCalledWith('');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: /#баг/i }));
    expect(onSelectTag).toHaveBeenCalledWith('баг');
  });
});
