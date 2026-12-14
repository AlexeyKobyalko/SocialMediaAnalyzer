import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Layout from './Layout';

describe('Layout, Navbar, and Footer', () => {
  it('renders skip-link, admin users nav, theme toggle, mobile menu, and scroll-to-top footer', () => {
    const onToggleTheme = vi.fn();
    const onLogout = vi.fn();
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    render(
      <MemoryRouter>
        <Layout
          currentUser={{ id: 1, email: 'admin@test.com', role: 'admin' }}
          socketConnected
          bookmarksCount={2}
          activityCount={5}
          theme="dark"
          onToggleTheme={onToggleTheme}
          onLogout={onLogout}
          notice={{ message: 'Подключено', isError: false }}
        >
          <h1>Контент</h1>
        </Layout>
      </MemoryRouter>
    );

    expect(screen.getByText('Перейти к основному контенту')).toHaveAttribute(
      'href',
      '#main-content'
    );
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Пользователи/i })).toHaveAttribute('href', '/users');

    fireEvent.click(screen.getByRole('button', { name: /Включить светлую тему/i }));
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    const burger = screen.getByRole('button', { name: /Открыть меню/i });
    expect(burger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(burger);
    expect(burger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(onLogout).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Прокрутить наверх/i }));
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

    scrollSpy.mockRestore();
  });

  it('hides admin users nav for regular user and shows Live pill for guests', () => {
    render(
      <MemoryRouter>
        <Layout
          currentUser={null}
          socketConnected
          bookmarksCount={0}
          activityCount={0}
          theme="light"
          onToggleTheme={vi.fn()}
          onLogout={vi.fn()}
          notice={null}
        >
          <p>Гость</p>
        </Layout>
      </MemoryRouter>
    );

    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Пользователи/i })).not.toBeInTheDocument();
  });
});
