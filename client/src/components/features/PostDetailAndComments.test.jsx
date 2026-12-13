import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PostDetailModal from './PostDetailModal';

const POST = {
  id: 'post-1',
  text: 'Большой обзор обновлений',
  platform: 'YouTube',
  sentiment: 'positive',
  sentimentScore: 0.7,
  likes: 50,
  views: 1000,
  createdAt: '2026-12-10T10:00:00.000Z',
  comments: [
    { _id: 'c-1', author: 'Анна', text: 'Отличный разбор!', sentiment: 'positive', likes: 4 },
  ],
};

describe('PostDetailModal & CommentSection', () => {
  it('displays post details and allows admin to add, like, edit, and delete comments', async () => {
    const onAddComment = vi.fn().mockResolvedValue(true);
    const onUpdateComment = vi.fn().mockResolvedValue(true);
    const onLikeComment = vi.fn();
    const onDeleteComment = vi.fn();

    render(
      <PostDetailModal
        post={POST}
        onClose={vi.fn()}
        currentUser={{ id: 1, role: 'admin', email: 'admin@test.com' }}
        editState={{ posts: {}, comments: {} }}
        onAddComment={onAddComment}
        onUpdateComment={onUpdateComment}
        onLikeComment={onLikeComment}
        onDeleteComment={onDeleteComment}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Отличный разбор!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+1 лайк' }));
    expect(onLikeComment).toHaveBeenCalledWith('post-1', 'c-1');

    fireEvent.click(screen.getByRole('button', { name: 'Изменить' }));
    fireEvent.change(screen.getByLabelText('Текст комментария'), {
      target: { value: 'Обновлённый комментарий' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => {
      expect(onUpdateComment).toHaveBeenCalledWith(
        'post-1',
        'c-1',
        expect.objectContaining({ text: 'Обновлённый комментарий' })
      );
      expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Текст нового комментария'), {
      target: { value: 'Новый коммент' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить комментарий' }));
    await waitFor(() => {
      expect(onAddComment).toHaveBeenCalledWith(
        'post-1',
        expect.objectContaining({ text: 'Новый коммент' })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(onDeleteComment).toHaveBeenCalledWith('post-1', 'c-1');
  });
});
