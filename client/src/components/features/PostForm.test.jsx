import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PostForm from './PostForm';

describe('PostForm', () => {
  it('runs auto-sentiment analysis preview and submits parsed post payload', async () => {
    const onSubmit = vi.fn();
    const analyzeFn = vi.fn().mockResolvedValue({
      data: { sentiment: 'positive', score: 0.95, confidence: 0.9 },
    });

    render(<PostForm editingPost={null} onSubmit={onSubmit} analyzeFn={analyzeFn} />);

    fireEvent.change(screen.getByLabelText('Текст публикации'), {
      target: { name: 'text', value: 'Отличный релиз, работает очень быстро!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Автоанализ тональности/i }));

    await waitFor(() => {
      expect(analyzeFn).toHaveBeenCalledWith('Отличный релиз, работает очень быстро!');
      expect(screen.getByText('+0.95')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Теги/i), {
      target: { name: 'tagsInput', value: '#релиз, скорость' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Опубликовать' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'Отличный релиз, работает очень быстро!',
        sentiment: 'positive',
        tags: ['релиз', 'скорость'],
      })
    );
  });

  it('populates fields in edit mode and supports cancel', () => {
    const onCancel = vi.fn();
    render(
      <PostForm
        editingPost={{
          id: 'p1',
          text: 'Старый текст',
          platform: 'VK',
          sentiment: 'negative',
          likes: 12,
          views: 300,
          tags: ['баг'],
        }}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />
    );

    expect(screen.getByDisplayValue('Старый текст')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
