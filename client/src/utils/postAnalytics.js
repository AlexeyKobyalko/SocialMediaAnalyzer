import { PLATFORMS } from '../data/initialPosts';

export function calculateER(post) {
  if (!post) return 0;
  const views = Number(post.views) || 0;
  if (views <= 0) return 0;
  const likes = Number(post.likes) || 0;
  const commentsCount = Array.isArray(post.comments) ? post.comments.length : 0;
  return Number((((likes + commentsCount) / views) * 100).toFixed(2));
}

export function calculateStats(posts = []) {
  const bySentiment = { positive: 0, neutral: 0, negative: 0 };
  let totalLikes = 0;
  let totalViews = 0;
  let totalComments = 0;
  let erSum = 0;

  for (const post of posts) {
    if (bySentiment[post.sentiment] !== undefined) {
      bySentiment[post.sentiment] += 1;
    }
    totalLikes += Number(post.likes) || 0;
    totalViews += Number(post.views) || 0;
    totalComments += Array.isArray(post.comments) ? post.comments.length : 0;
    erSum += calculateER(post);
  }

  const averageER = posts.length > 0 ? Number((erSum / posts.length).toFixed(2)) : 0;

  return {
    total: posts.length,
    bySentiment,
    totalLikes,
    totalViews,
    totalComments,
    averageER,
  };
}

export function buildPlatformBarData(posts = []) {
  return PLATFORMS.map((platform) => {
    const items = posts.filter((post) => post.platform === platform);
    const positive = items.filter((post) => post.sentiment === 'positive').length;
    const neutral = items.filter((post) => post.sentiment === 'neutral').length;
    const negative = items.filter((post) => post.sentiment === 'negative').length;
    return {
      platform,
      positive,
      neutral,
      negative,
      total: positive + neutral + negative,
    };
  });
}

export function buildTimelineData(posts = [], maxPoints = 6) {
  if (!posts.length) return [];

  const sorted = [...posts].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  });

  const grouped = new Map();
  for (const post of sorted) {
    const dateStr = post.createdAt
      ? new Date(post.createdAt).toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'short',
        })
      : 'Сегодня';

    if (!grouped.has(dateStr)) {
      grouped.set(dateStr, { date: dateStr, views: 0, likes: 0 });
    }
    const entry = grouped.get(dateStr);
    entry.views += Number(post.views) || 0;
    entry.likes += Number(post.likes) || 0;
  }

  return Array.from(grouped.values()).slice(-maxPoints);
}

export function buildTagCloud(posts = [], limit = 16) {
  const counts = new Map();

  for (const post of posts) {
    if (!Array.isArray(post.tags)) continue;
    for (const rawTag of post.tags) {
      const normalized = String(rawTag || '').trim().toLowerCase();
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
    }
  }

  const entries = Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit);

  const maxCount = entries.length > 0 ? entries[0].count : 1;

  return entries.map((item) => ({
    ...item,
    weight: maxCount > 1 ? Number((0.85 + (item.count / maxCount) * 0.4).toFixed(2)) : 1,
  }));
}
