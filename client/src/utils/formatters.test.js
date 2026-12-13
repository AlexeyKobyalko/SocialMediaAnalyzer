import { describe, it, expect } from 'vitest';
import {
  formatTime,
  formatDate,
  formatPercent,
  formatScore,
  getSentimentLabel,
} from './formatters';

describe('formatters', () => {
  it('formats percent and signed sentiment score', () => {
    expect(formatPercent(5.5)).toBe('5.50%');
    expect(formatPercent(null)).toBe('0.00%');
    expect(formatScore(0.75)).toBe('+0.75');
    expect(formatScore(-0.4)).toBe('-0.40');
    expect(formatScore(0)).toBe('0.00');
  });

  it('maps sentiment codes to Russian labels', () => {
    expect(getSentimentLabel('positive')).toBe('Позитив');
    expect(getSentimentLabel('negative')).toBe('Негатив');
    expect(getSentimentLabel('neutral')).toBe('Нейтрал');
  });

  it('formats timestamps and handles empty values', () => {
    expect(formatTime('')).toBe('');
    expect(formatDate('')).toBe('');
    expect(formatTime('2026-12-10T10:30:00.000Z')).not.toBe('');
    expect(formatDate('2026-12-10T10:30:00.000Z')).not.toBe('');
  });
});
