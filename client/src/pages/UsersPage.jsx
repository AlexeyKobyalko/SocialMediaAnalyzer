import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { fetchUsers, updateUser, deleteUser } from '../api';
import { formatDate } from '../utils/formatters';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Icon from '../components/ui/Icon';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';

function UsersPage({ currentUser, onlineUsers = [], onNotify, onSelfUpdated }) {
  const isAdmin = currentUser?.role === 'admin';

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [editingUser, setEditingUser] = useState(null);
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState('user');
  const [editPassword, setEditPassword] = useState('');
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingUser, setDeletingUser] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetchUsers();
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.response?.data?.error || 'Не удалось загрузить список пользователей');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const onlineMap = useMemo(
    () => new Map(onlineUsers.map((entry) => [entry.id, entry])),
    [onlineUsers]
  );

  const stats = useMemo(() => {
    const adminsCount = users.filter((u) => u.role === 'admin').length;
    const onlineCount = users.filter((u) => onlineMap.has(u.id)).length;
    return {
      total: users.length,
      admins: adminsCount,
      regular: users.length - adminsCount,
      online: onlineCount,
    };
  }, [users, onlineMap]);

  const visibleUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) {
        return false;
      }
      if (query && !String(user.email || '').toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter]);

  const openEditModal = (user) => {
    setEditingUser(user);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditPassword('');
    setEditError(null);
  };

  const closeEditModal = () => {
    if (saving) return;
    setEditingUser(null);
    setEditError(null);
    setEditPassword('');
  };

  const handleSaveUser = async (event) => {
    event.preventDefault();
    if (!editingUser) return;

    const payload = {};
    const trimmedEmail = editEmail.trim().toLowerCase();

    if (trimmedEmail !== editingUser.email.toLowerCase()) {
      payload.email = trimmedEmail;
    }
    if (editRole !== editingUser.role) {
      payload.role = editRole;
    }
    if (editPassword.trim() !== '') {
      payload.password = editPassword;
    }

    if (Object.keys(payload).length === 0) {
      setEditError('Измените хотя бы одно поле перед сохранением');
      return;
    }

    setSaving(true);
    setEditError(null);

    try {
      const response = await updateUser(editingUser.id, payload);
      const updated = response.data.user;
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
      );
      if (updated.id === currentUser?.id) {
        onSelfUpdated?.(updated);
      }
      onNotify?.(`Пользователь ${updated.email} обновлён`);
      setEditingUser(null);
      setEditPassword('');
    } catch (err) {
      setEditError(err.response?.data?.error || 'Не удалось обновить пользователя');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      await deleteUser(deletingUser.id);
      setUsers((prev) => prev.filter((item) => item.id !== deletingUser.id));
      onNotify?.(`Пользователь ${deletingUser.email} удалён`);
      setDeletingUser(null);
    } catch (err) {
      onNotify?.(err.response?.data?.error || 'Не удалось удалить пользователя', true);
    } finally {
      setDeleting(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="dashboard-stack">
        <section className="page-hero">
          <span className="brand-tag">Admin RBAC</span>
          <h1 className="page-title">Управление пользователями</h1>
          <p className="page-subtitle">
            Просмотр зарегистрированных аккаунтов, управление ролями и отзыв доступа.
          </p>
        </section>
        <EmptyState
          title="Требуется авторизация"
          description="Войдите под учётной записью администратора для управления пользователями."
          action={
            <Link to="/auth" className="btn btn-primary">
              Войти в систему
            </Link>
          }
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="dashboard-stack">
        <section className="page-hero">
          <span className="brand-tag">Admin RBAC</span>
          <h1 className="page-title">Управление пользователями</h1>
        </section>
        <EmptyState
          title="Доступ ограничен"
          description="Раздел управления пользователями доступен только администраторам системы."
          action={
            <Link to="/" className="btn btn-primary">
              Вернуться к аналитике
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="dashboard-stack">
      <section className="page-hero">
        <span className="brand-tag">Admin RBAC</span>
        <h1 className="page-title">Управление пользователями</h1>
        <p className="page-subtitle">
          Меняйте роли, редактируйте email, сбрасывайте пароли и удаляйте учётные записи — изменения
          вступают в силу мгновенно для всех активных сессий.
        </p>
      </section>

      <section className="stats-grid" aria-label="Сводка по пользователям">
        <div className="stat-card stat-card-lime">
          <div className="stat-card-top">
            <span className="stat-card-label">Всего аккаунтов</span>
            <span className="stat-pill-badge">PostgreSQL</span>
          </div>
          <div className="stat-card-value">{stats.total}</div>
          <div className="stat-card-sub">Зарегистрировано в системе</div>
        </div>

        <div className="stat-card stat-card-indigo">
          <div className="stat-card-top">
            <span className="stat-card-label">Администраторы</span>
            <span className="stat-pill-badge">ADMIN</span>
          </div>
          <div className="stat-card-value">{stats.admins}</div>
          <div className="stat-card-sub">Полный доступ к CRUD и RBAC</div>
        </div>

        <div className="stat-card stat-card-emerald">
          <div className="stat-card-top">
            <span className="stat-card-label">Пользователи</span>
            <span className="stat-pill-badge">USER</span>
          </div>
          <div className="stat-card-value">{stats.regular}</div>
          <div className="stat-card-sub">Аналитика, закладки и пресеты</div>
        </div>

        <div className="stat-card stat-card-pink">
          <div className="stat-card-top">
            <span className="stat-card-label">Сейчас онлайн</span>
            <span className="stat-pill-badge">LIVE</span>
          </div>
          <div className="stat-card-value">{stats.online}</div>
          <div className="stat-card-sub">Активных WebSocket-пользователей</div>
        </div>
      </section>

      <section className="panel-card" aria-labelledby="users-list-heading">
        <div className="panel-header">
          <h2 id="users-list-heading">Учётные записи ({visibleUsers.length})</h2>
          <Button variant="ghost" size="sm" onClick={loadUsers} disabled={loading}>
            Обновить список
          </Button>
        </div>

        <div className="users-toolbar">
          <div className="search-row users-search-row">
            <label htmlFor="users-search-input" className="sr-only">
              Поиск по email
            </label>
            <Icon name="search" className="search-icon" />
            <input
              id="users-search-input"
              type="search"
              className="field-control"
              placeholder="Поиск по email..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="field-group users-role-filter">
            <label htmlFor="users-role-select" className="sr-only">
              Фильтр по роли
            </label>
            <select
              id="users-role-select"
              className="field-control"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="all">Все роли</option>
              <option value="admin">Только админы</option>
              <option value="user">Только пользователи</option>
            </select>
          </div>
        </div>

        {loading && (
          <div className="state-panel" role="status" aria-live="polite">
            <div className="pulse-loader" />
            <span>Загрузка списка пользователей...</span>
          </div>
        )}

        {error && !loading && (
          <EmptyState
            title="Ошибка загрузки"
            description={error}
            action={
              <Button variant="primary" onClick={loadUsers}>
                Повторить запрос
              </Button>
            }
          />
        )}

        {!loading && !error && visibleUsers.length === 0 && (
          <EmptyState
            title="Пользователи не найдены"
            description="Попробуйте изменить поисковый запрос или фильтр роли."
          />
        )}

        {!loading && !error && visibleUsers.length > 0 && (
          <ul className="users-list">
            {visibleUsers.map((user) => {
              const isSelf = user.id === currentUser.id;
              const onlineEntry = onlineMap.get(user.id);
              return (
                <li key={user.id} className="user-row-card">
                  <div className="user-row-main">
                    <span className="nav-avatar" aria-hidden="true">
                      {String(user.email || '?')[0].toUpperCase()}
                    </span>

                    <div className="user-row-info">
                      <div className="user-row-title">
                        <strong>{user.email}</strong>
                        <span className={`nav-role-badge role-${user.role}`}>{user.role}</span>
                        {isSelf && <Badge variant="er">Это вы</Badge>}
                        {onlineEntry && (
                          <span className="user-online-pill">
                            <span className="presence-dot" aria-hidden="true" />
                            Онлайн ({onlineEntry.sessionsCount})
                          </span>
                        )}
                      </div>
                      <div className="user-row-meta">
                        <span>ID #{user.id}</span>
                        {user.createdAt && (
                          <span>Регистрация: {formatDate(user.createdAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="user-row-actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(user)}
                    >
                      <Icon name="edit" size="sm" />
                      Изменить
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isSelf}
                      title={isSelf ? 'Нельзя удалить собственную учётную запись' : undefined}
                      onClick={() => setDeletingUser(user)}
                    >
                      <Icon name="trash" size="sm" />
                      Удалить
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal
        isOpen={Boolean(editingUser)}
        onClose={closeEditModal}
        title={editingUser ? `Редактирование: ${editingUser.email}` : ''}
        titleId="edit-user-modal-title"
      >
        {editingUser && (
          <form onSubmit={handleSaveUser} className="auth-page-form">
            <div className="field-group">
              <label htmlFor="edit-user-email">Email</label>
              <input
                id="edit-user-email"
                type="email"
                className="field-control"
                value={editEmail}
                onChange={(event) => setEditEmail(event.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="edit-user-role">Роль</label>
              <select
                id="edit-user-role"
                className="field-control"
                value={editRole}
                disabled={editingUser.id === currentUser.id}
                onChange={(event) => setEditRole(event.target.value)}
              >
                <option value="user">Пользователь (user)</option>
                <option value="admin">Администратор (admin)</option>
              </select>
              {editingUser.id === currentUser.id && (
                <span className="chart-subtitle">
                  Нельзя снять права администратора с самого себя.
                </span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="edit-user-password">Новый пароль (опционально)</label>
              <input
                id="edit-user-password"
                type="password"
                className="field-control"
                placeholder="Оставьте пустым, чтобы не менять (мин. 6 символов)"
                minLength={6}
                value={editPassword}
                onChange={(event) => setEditPassword(event.target.value)}
              />
            </div>

            {editError && (
              <div className="auth-page-error" role="alert">
                {editError}
              </div>
            )}

            <div className="form-actions">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить изменения'}
              </Button>
              <Button type="button" variant="ghost" onClick={closeEditModal} disabled={saving}>
                Отмена
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(deletingUser)}
        onClose={() => !deleting && setDeletingUser(null)}
        title="Удаление пользователя"
        titleId="delete-user-modal-title"
      >
        {deletingUser && (
          <div className="dashboard-stack">
            <p className="page-subtitle">
              Вы уверены, что хотите удалить пользователя <strong>{deletingUser.email}</strong> (
              {deletingUser.role})? Его активные сессии будут немедленно завершены, а сохранённые
              закладки и пресеты удалены.
            </p>
            <div className="form-actions">
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? 'Удаление...' : 'Удалить пользователя'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={deleting}
                onClick={() => setDeletingUser(null)}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default UsersPage;
