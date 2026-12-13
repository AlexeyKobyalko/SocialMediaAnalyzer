import { calculateER } from './postAnalytics';

export function parseTagsInput(rawTags) {
  if (typeof rawTags !== 'string') return [];
  const seen = new Set();
  const result = [];

  for (const part of rawTags.split(',')) {
    const cleaned = part.trim().replace(/^#+/, '');
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      result.push(cleaned);
    }
  }

  return result;
}

export function filterPosts(posts = [], filters = {}, options = {}) {
  const { platform = 'all', sentiment = 'all', tag = '' } = filters;
  const { onlyBookmarked = false, bookmarks = [] } = options;
  const bookmarkSet = new Set(bookmarks);
  const normalizedTag = String(tag || '').trim().toLowerCase();

  return posts.filter((post) => {
    if (onlyBookmarked && !bookmarkSet.has(post.id)) {
      return false;
    }
    if (platform !== 'all' && post.platform !== platform) {
      return false;
    }
    if (sentiment !== 'all' && post.sentiment !== sentiment) {
      return false;
    }
    if (normalizedTag) {
      const tags = Array.isArray(post.tags)
        ? post.tags.map((item) => String(item).toLowerCase())
        : [];
      if (!tags.includes(normalizedTag)) {
        return false;
      }
    }
    return true;
  });
}

export function sortPosts(posts = [], sortBy = 'id') {
  return [...posts].sort((a, b) => {
    if (sortBy === 'likes') return (Number(b.likes) || 0) - (Number(a.likes) || 0);
    if (sortBy === 'views') return (Number(b.views) || 0) - (Number(a.views) || 0);
    if (sortBy === 'er') return calculateER(b) - calculateER(a);
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeB - timeA;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}
