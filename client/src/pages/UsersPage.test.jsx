import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UsersPage from './UsersPage';

vi.mock('../api', () => ({
  fetchUsers: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}));

import { fetchUsers, updateUser, deleteUser } from '../api';

const ADMIN_USER = { id: 1, email: 'admin@test.com', role: 'admin' };
const REGULAR_USER = { id: 2, email: 'user@test.com', role: 'user' };

describe('UsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks access for unauthenticated users and regular users', () => {
    const { rerender } = render(
      <MemoryRouter>
        <UsersPage currentUser={null} />
      </MemoryRouter>
    );
    expect(screen.getByText('Требуется авторизация')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <UsersPage currentUser={REGULAR_USER} />
      </MemoryRouter>
    );
    expect(screen.getByText('Доступ ограничен')).toBeInTheDocument();
  });

  it('loads users, filters, edits role/email, and deletes another user', async () => {
    const onNotify = vi.fn();
    fetchUsers.mockResolvedValue({
      data: [
        { id: 1, email: 'admin@test.com', role: 'admin', createdAt: '2026-12-01T10:00:00.000Z' },
        { id: 2, email: 'user@test.com', role: 'user', createdAt: '2026-12-02T10:00:00.000Z' },
      ],
    });
    updateUser.mockResolvedValue({
      data: {
        user: { id: 2, email: 'editor@test.com', role: 'admin', createdAt: '2026-12-02T10:00:00.000Z' },
      },
    });
    deleteUser.mockResolvedValue({ data: { message: 'ok' } });

    render(
      <MemoryRouter>
        <UsersPage
          currentUser={ADMIN_USER}
          onlineUsers={[{ id: 1, email: 'admin@test.com', role: 'admin', sessionsCount: 1 }]}
          onNotify={onNotify}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('admin@test.com')).toBeInTheDocument();
      expect(screen.getByText('user@test.com')).toBeInTheDocument();
    });

    expect(screen.getByText('Онлайн (1)')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: /Удалить/i });
    expect(deleteButtons[0]).toBeDisabled();
    expect(deleteButtons[1]).not.toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Поиск по email...'), {
      target: { value: 'user@' },
    });
    expect(screen.queryByText('admin@test.com')).not.toBeInTheDocument();
    expect(screen.getByText('user@test.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Изменить/i }));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'editor@test.com' },
    });
    fireEvent.change(screen.getByLabelText('Роль'), {
      target: { value: 'admin' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Сохранить изменения/i }));

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledWith(2, {
        email: 'editor@test.com',
        role: 'admin',
      });
      expect(onNotify).toHaveBeenCalledWith('Пользователь editor@test.com обновлён');
    });

    fireEvent.change(screen.getByPlaceholderText('Поиск по email...'), {
      target: { value: '' },
    });
    await waitFor(() => {
      expect(screen.getByText('editor@test.com')).toBeInTheDocument();
    });

    const updatedDeleteButtons = screen.getAllByRole('button', { name: /Удалить/i });
    fireEvent.click(updatedDeleteButtons[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Удалить пользователя' }));

    await waitFor(() => {
      expect(deleteUser).toHaveBeenCalledWith(2);
      expect(screen.queryByText('editor@test.com')).not.toBeInTheDocument();
    });
  });
});
