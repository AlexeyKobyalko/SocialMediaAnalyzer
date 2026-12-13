export function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatPercent(value) {
  const num = Number(value) || 0;
  return `${num.toFixed(2)}%`;
}

export function formatScore(value) {
  const num = Number(value) || 0;
  return num > 0 ? `+${num.toFixed(2)}` : num.toFixed(2);
}

export function getSentimentLabel(sentiment) {
  if (sentiment === 'positive') return 'Позитив';
  if (sentiment === 'negative') return 'Негатив';
  return 'Нейтрал';
}
