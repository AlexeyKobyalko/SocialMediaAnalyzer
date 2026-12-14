import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Pagination from './Pagination';
import { buildPageTokens } from '../../utils/pagination';
import DashboardPage from '../../pages/DashboardPage';

function makePosts(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `post-${index + 1}`,
    text: `Публикация номер ${index + 1}`,
    platform: 'Twitter',
    sentiment: 'positive',
    sentimentScore: 0.8,
    likes: 10 + index,
    views: 100 + index * 10,
    tags: ['релиз'],
    comments: [],
    createdAt: new Date(Date.UTC(2026, 11, 14, 12, 0, count - index)).toISOString(),
  }));
}

describe('Pagination and feed paging', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('builds compact page tokens with ellipsis for large page counts', () => {
    expect(buildPageTokens(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPageTokens(1, 84)).toEqual([1, 2, 'ellipsis-right', 84]);
    expect(buildPageTokens(10, 84)).toEqual([1, 'ellipsis-left', 9, 10, 11, 'ellipsis-right', 84]);
    expect(buildPageTokens(84, 84)).toEqual([1, 'ellipsis-left', 83, 84]);
  });

  it('hides pagination when items fit in smallest page size and handles controls', () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();

    const { rerender } = render(
      <Pagination
        currentPage={1}
        totalItems={8}
        pageSize={12}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    rerender(
      <Pagination
        currentPage={2}
        totalItems={1000}
        pageSize={12}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    );

    expect(screen.getByText('13–24')).toBeInTheDocument();
    expect(screen.getByText('1000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Страница 2' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Предыдущая страница' }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Следующая страница' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Страница 84' }));
    expect(onPageChange).toHaveBeenCalledWith(84);

    fireEvent.change(screen.getByLabelText('Количество публикаций на странице'), {
      target: { value: '24' },
    });
    expect(onPageSizeChange).toHaveBeenCalledWith(24);
  });

  it('renders only one page of cards in DashboardPage while preserving total count', () => {
    Element.prototype.scrollIntoView = vi.fn();
    const posts = makePosts(30);

    render(
      <DashboardPage
        posts={posts}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        currentUser={null}
        editState={{ posts: {}, comments: {} }}
        editingPost={null}
        onSubmitPost={vi.fn()}
        onStartEditPost={vi.fn()}
        onCancelEditPost={vi.fn()}
        onPostTyping={vi.fn()}
        onDeletePost={vi.fn()}
        searchInput=""
        onSearchChange={vi.fn()}
        filters={{ platform: 'all', sentiment: 'all', tag: '', sortBy: 'id' }}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        bookmarks={[]}
        onToggleBookmark={vi.fn()}
        filterPresets={[]}
        onSavePreset={vi.fn()}
        onApplyPreset={vi.fn()}
        onDeletePreset={vi.fn()}
        onOpenDetail={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    expect(screen.getByText('Лента публикаций (30)')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(12);

    fireEvent.click(screen.getByRole('button', { name: 'Страница 3' }));
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.getByText('25–30')).toBeInTheDocument();
  });
});
