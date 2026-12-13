import { describe, it, expect } from 'vitest';
import { parseTagsInput, filterPosts, sortPosts } from './postFilters';

const POSTS = [
  {
    id: 'p1',
    platform: 'Telegram',
    sentiment: 'positive',
    likes: 50,
    views: 1000,
    tags: ['релиз', 'скорость'],
    comments: [],
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'p2',
    platform: 'VK',
    sentiment: 'negative',
    likes: 120,
    views: 2000,
    tags: ['баг'],
    comments: [{ _id: 'c1' }, { _id: 'c2' }],
    createdAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 'p3',
    platform: 'YouTube',
    sentiment: 'neutral',
    likes: 30,
    views: 250,
    tags: ['видео', 'релиз'],
    comments: [],
    createdAt: '2026-12-11T10:00:00.000Z',
  },
];

describe('postFilters utilities', () => {
  it('parses comma-separated tags and deduplicates case-insensitively', () => {
    expect(parseTagsInput('#Релиз, скорость, релиз, , ##аналитика')).toEqual([
      'Релиз',
      'скорость',
      'аналитика',
    ]);
    expect(parseTagsInput(null)).toEqual([]);
  });

  it('filters posts by platform, sentiment, tag, and bookmarks', () => {
    expect(filterPosts(POSTS, { platform: 'Telegram' })).toHaveLength(1);
    expect(filterPosts(POSTS, { sentiment: 'negative' })).toHaveLength(1);
    expect(filterPosts(POSTS, { tag: 'РЕЛИЗ' })).toHaveLength(2);
    expect(filterPosts(POSTS, {}, { onlyBookmarked: true, bookmarks: ['p2'] })).toHaveLength(1);
  });

  it('sorts posts by date, likes, views, and ER', () => {
    expect(sortPosts(POSTS, 'id').map((p) => p.id)).toEqual(['p2', 'p3', 'p1']);
    expect(sortPosts(POSTS, 'likes').map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);
    expect(sortPosts(POSTS, 'views').map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);
    expect(sortPosts(POSTS, 'er').map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
  });
});
