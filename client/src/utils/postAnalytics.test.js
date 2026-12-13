import { describe, it, expect } from 'vitest';
import {
  calculateER,
  calculateStats,
  buildPlatformBarData,
  buildTimelineData,
  buildTagCloud,
} from './postAnalytics';

const SAMPLE_POSTS = [
  {
    id: '1',
    platform: 'Telegram',
    sentiment: 'positive',
    likes: 100,
    views: 2000,
    tags: ['релиз', 'скорость'],
    comments: [{ _id: 'c1', text: 'Круто' }],
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: '2',
    platform: 'VK',
    sentiment: 'negative',
    likes: 20,
    views: 500,
    tags: ['баг', 'релиз'],
    comments: [],
    createdAt: '2026-12-11T10:00:00.000Z',
  },
  {
    id: '3',
    platform: 'Telegram',
    sentiment: 'neutral',
    likes: 0,
    views: 0,
    tags: [],
    comments: [],
    createdAt: '2026-12-12T10:00:00.000Z',
  },
];

describe('postAnalytics utilities', () => {
  it('calculates engagement rate accurately and handles zero views', () => {
    expect(calculateER(SAMPLE_POSTS[0])).toBe(5.05);
    expect(calculateER(SAMPLE_POSTS[1])).toBe(4);
    expect(calculateER(SAMPLE_POSTS[2])).toBe(0);
    expect(calculateER(null)).toBe(0);
  });

  it('aggregates summary statistics including average ER', () => {
    const stats = calculateStats(SAMPLE_POSTS);
    expect(stats.total).toBe(3);
    expect(stats.bySentiment).toEqual({ positive: 1, neutral: 1, negative: 1 });
    expect(stats.totalLikes).toBe(120);
    expect(stats.totalViews).toBe(2500);
    expect(stats.totalComments).toBe(1);
    expect(stats.averageER).toBe(3.02);
    expect(calculateStats([]).averageER).toBe(0);
  });

  it('builds stacked bar data for all platforms', () => {
    const bars = buildPlatformBarData(SAMPLE_POSTS);
    const telegram = bars.find((b) => b.platform === 'Telegram');
    const vk = bars.find((b) => b.platform === 'VK');

    expect(telegram).toMatchObject({ positive: 1, neutral: 1, negative: 0, total: 2 });
    expect(vk).toMatchObject({ positive: 0, neutral: 0, negative: 1, total: 1 });
  });

  it('builds chronological timeline data', () => {
    const timeline = buildTimelineData(SAMPLE_POSTS);
    expect(timeline).toHaveLength(3);
    expect(timeline[0].views).toBe(2000);
    expect(buildTimelineData([])).toEqual([]);
  });

  it('builds weighted tag cloud sorted by frequency', () => {
    const cloud = buildTagCloud(SAMPLE_POSTS);
    expect(cloud[0]).toMatchObject({ tag: 'релиз', count: 2 });
    expect(cloud[0].weight).toBeGreaterThan(cloud[1].weight);
  });
});
