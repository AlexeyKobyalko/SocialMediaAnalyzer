import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PostCard from './PostCard';

const POST = {
  id: 'post-1',
  text: 'Отличный релиз сервиса!',
  platform: 'Telegram',
  sentiment: 'positive',
  sentimentScore: 0.9,
  likes: 100,
  views: 2000,
  tags: ['релиз', 'скорость'],
  comments: [{ _id: 'c1', text: 'Супер' }],
  createdAt: '2026-12-10T10:00:00.000Z',
};

describe('PostCard', () => {
  it('renders Schema.org SocialMediaPosting, ER badge, bookmark toggle, and hides admin controls for guests', () => {
    const onToggleBookmark = vi.fn();
    const onSelectTag = vi.fn();
    const onOpenDetail = vi.fn();

    const { container } = render(
      <PostCard
        post={POST}
        currentUser={null}
        isBookmarked={false}
        onToggleBookmark={onToggleBookmark}
        onSelectTag={onSelectTag}
        onOpenDetail={onOpenDetail}
      />
    );

    const article = container.querySelector('article');
    expect(article).toHaveAttribute('itemType', 'https://schema.org/SocialMediaPosting');
    expect(screen.getByText('ER 5.05%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Редактировать/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Добавить в отслеживаемые/i }));
    expect(onToggleBookmark).toHaveBeenCalledWith('post-1');

    fireEvent.click(screen.getByRole('button', { name: '#релиз' }));
    expect(onSelectTag).toHaveBeenCalledWith('релиз');

    fireEvent.click(screen.getByRole('button', { name: /Подробнее/i }));
    expect(onOpenDetail).toHaveBeenCalledWith(POST);
  });

  it('shows admin controls and disables them when locked by another admin', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const { rerender } = render(
      <PostCard
        post={POST}
        currentUser={{ id: 1, role: 'admin', email: 'admin@test.com' }}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Редактировать/i }));
    expect(onEdit).toHaveBeenCalledWith(POST);
    fireEvent.click(screen.getByRole('button', { name: /Удалить/i }));
    expect(onDelete).toHaveBeenCalledWith('post-1');

    rerender(
      <PostCard
        post={POST}
        currentUser={{ id: 1, role: 'admin', email: 'admin@test.com' }}
        postLock={{ adminId: 99, adminEmail: 'other@test.com', isTyping: true }}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText(/Редактирует other@test.com/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Занято: other@test.com/i })).toBeDisabled();
  });
});
