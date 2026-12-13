import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PostFilters from './PostFilters';

describe('PostFilters', () => {
  const baseFilters = { platform: 'all', sentiment: 'all', tag: '', sortBy: 'id' };

  it('updates search, selects, and presets', async () => {
    const onSearchChange = vi.fn();
    const onChange = vi.fn();
    const onSavePreset = vi.fn().mockResolvedValue(true);
    const onApplyPreset = vi.fn();
    const onDeletePreset = vi.fn();
    const onReset = vi.fn();

    render(
      <PostFilters
        filters={{ ...baseFilters, platform: 'Telegram' }}
        searchInput=""
        onSearchChange={onSearchChange}
        onChange={onChange}
        presets={[{ id: 'pr-1', name: 'Telegram Top', platform: 'Telegram' }]}
        onSavePreset={onSavePreset}
        onApplyPreset={onApplyPreset}
        onDeletePreset={onDeletePreset}
        onReset={onReset}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/Поиск публикаций/i), {
      target: { value: 'релиз' },
    });
    expect(onSearchChange).toHaveBeenCalledWith('релиз');

    fireEvent.change(screen.getByLabelText('Сортировка'), {
      target: { name: 'sortBy', value: 'er' },
    });
    expect(onChange).toHaveBeenCalledWith({
      platform: 'Telegram',
      sentiment: 'all',
      tag: '',
      sortBy: 'er',
    });

    fireEvent.change(screen.getByPlaceholderText(/Сохранить текущие фильтры/i), {
      target: { value: 'Мой пресет' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Сохранить пресет/i }));
    await waitFor(() => {
      expect(onSavePreset).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Мой пресет', platform: 'Telegram' })
      );
      expect(screen.getByPlaceholderText(/Сохранить текущие фильтры/i)).toHaveValue('');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Telegram Top' }));
    expect(onApplyPreset).toHaveBeenCalledWith(expect.objectContaining({ id: 'pr-1' }));

    fireEvent.click(screen.getByRole('button', { name: /Удалить пресет Telegram Top/i }));
    expect(onDeletePreset).toHaveBeenCalledWith('pr-1');

    fireEvent.click(screen.getByRole('button', { name: /Сбросить фильтры/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
