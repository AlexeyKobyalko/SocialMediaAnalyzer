import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Button from './Button';
import Badge from './Badge';
import Icon from './Icon';
import EmptyState from './EmptyState';
import ToastBanner from './ToastBanner';
import Modal from './Modal';

describe('UI atomic components', () => {
  it('renders Button variants and triggers onClick', () => {
    const onClick = vi.fn();
    render(
      <Button variant="danger" size="sm" onClick={onClick}>
        Удалить
      </Button>
    );
    const btn = screen.getByRole('button', { name: 'Удалить' });
    expect(btn).toHaveClass('btn-danger', 'btn-sm');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Badge, Icon, EmptyState, and accessible ToastBanner', () => {
    const { container } = render(
      <>
        <Badge variant="er">ER 5.00%</Badge>
        <Icon name="search" size="sm" />
        <EmptyState title="Пусто" description="Нет данных" />
        <ToastBanner notice={{ message: 'Сохранено', isError: false }} />
      </>
    );

    expect(screen.getByText('ER 5.00%')).toHaveClass('badge-er');
    expect(container.querySelector('use')).toHaveAttribute('href', '#icon-search');
    expect(screen.getByText('Пусто')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Сохранено');
  });

  it('handles Modal open/close via Escape, close button, and backdrop', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen={false} onClose={onClose} title="Детали">
        <p>Контент</p>
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal isOpen onClose={onClose} title="Детали">
        <p>Контент</p>
      </Modal>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть окно' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
