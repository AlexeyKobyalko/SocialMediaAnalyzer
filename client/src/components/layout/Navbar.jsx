import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

function Navbar({
  currentUser,
  socketConnected,
  bookmarksCount,
  activityCount,
  theme,
  onToggleTheme,
  onLogout,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMenu = () => setMobileMenuOpen(false);

  const isAdmin = currentUser?.role === 'admin';

  const navItems = [
    { to: '/', label: 'Аналитика', icon: 'chart', end: true },
    { to: '/bookmarks', label: 'Отслеживаемые', icon: 'bookmark', count: bookmarksCount },
    { to: '/activity', label: 'Активность', icon: 'activity', count: currentUser ? activityCount : null },
    ...(isAdmin ? [{ to: '/users', label: 'Пользователи', icon: 'users' }] : []),
  ];

  return (
    <header className="site-header">
      <div className="container">
        <div className="navbar">
          <Link to="/" className="navbar-brand" onClick={closeMenu}>
            <span className="brand-tag">Analytics Hub</span>
            <span className="navbar-brand-title">SocialMediaAnalyzer</span>
          </Link>

          <nav
            className="navbar-links-desktop"
            aria-label="Основная навигация"
            itemScope
            itemType="https://schema.org/SiteNavigationElement"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                itemProp="url"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <Icon name={item.icon} size="sm" />
                <span itemProp="name">{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="nav-count">{item.count}</span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="navbar-actions">
            <span
              className={`live-status-pill ${socketConnected ? 'is-online' : 'is-offline'}`}
              title={socketConnected ? 'WebSocket подключен' : 'Переподключение...'}
            >
              <span className="live-dot" aria-hidden="true" />
              {socketConnected ? 'Live' : 'Offline'}
            </span>

            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
              title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </Button>

            <div className="navbar-auth-desktop">
              {currentUser ? (
                <div className="nav-profile-pill">
                  <span className="nav-avatar" aria-hidden="true">
                    {currentUser.email[0].toUpperCase()}
                  </span>
                  <div className="nav-user-details">
                    <span className="nav-user-email">{currentUser.email}</span>
                    <span className={`nav-role-badge role-${currentUser.role}`}>
                      {currentUser.role}
                    </span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={onLogout}>
                    Выйти
                  </Button>
                </div>
              ) : (
                <Link to="/auth" className="btn btn-primary btn-sm">
                  Войти
                </Link>
              )}
            </div>

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div id="mobile-nav-drawer" className="mobile-drawer">
            <nav className="mobile-drawer-links" aria-label="Мобильная навигация">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMenu}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <Icon name={item.icon} size="sm" />
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="mobile-drawer-auth">
              {currentUser ? (
                <>
                  <div className="nav-profile-pill">
                    <span className="nav-avatar" aria-hidden="true">
                      {currentUser.email[0].toUpperCase()}
                    </span>
                    <div className="nav-user-details">
                      <span className="nav-user-email">{currentUser.email}</span>
                      <span className={`nav-role-badge role-${currentUser.role}`}>
                        {currentUser.role}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      closeMenu();
                      onLogout();
                    }}
                  >
                    Выйти из аккаунта
                  </Button>
                </>
              ) : (
                <Link to="/auth" className="btn btn-primary btn-sm" onClick={closeMenu}>
                  Войти / Регистрация
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default Navbar;
