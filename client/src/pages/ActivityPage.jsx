import { Link } from 'react-router-dom';
import { formatTime } from '../utils/formatters';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';

function ActivityPage({ currentUser, socketConnected, activityLogs, onlineUsers, presenceLog }) {
  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="dashboard-stack">
      <section className="page-hero">
        <span className="brand-tag">Socket.IO Realtime</span>
        <h1 className="page-title">Журнал событий и мониторинг онлайн</h1>
        <p className="page-subtitle">
          Все изменения публикаций и комментариев фиксируются в MongoDB и мгновенно доставляются
          подключённым клиентам по WebSocket.
        </p>
      </section>

      {!currentUser ? (
        <EmptyState
          title="Требуется авторизация"
          description="Войдите в аккаунт, чтобы просматривать журнал активности в реальном времени."
          action={
            <Link to="/auth" className="btn btn-primary">
              Войти в систему
            </Link>
          }
        />
      ) : (
        <div className="activity-grid">
          <section className="panel-card" aria-labelledby="activity-log-heading">
            <div className="panel-header">
              <div>
                <h2 id="activity-log-heading">История изменений ({activityLogs.length})</h2>
                <span className="chart-subtitle">
                  Статус канала: {socketConnected ? 'подключено' : 'переподключение'}
                </span>
              </div>
            </div>

            {activityLogs.length === 0 ? (
              <p className="page-subtitle">История изменений пока пуста.</p>
            ) : (
              <ul className="activity-list">
                {activityLogs.map((log) => (
                  <li key={log.id || log._id} className="activity-item">
                    <div className="activity-item-top">
                      <Badge
                        variant={
                          String(log.action).includes('delete') ||
                          String(log.action).includes('clear')
                            ? 'sentiment-negative'
                            : 'sentiment-positive'
                        }
                      >
                        {log.entityType === 'post'
                          ? 'Пост'
                          : log.entityType === 'user'
                            ? 'Пользователь'
                            : 'Комментарий'}
                      </Badge>
                      <span className="activity-summary">{log.summary}</span>
                      <span className="realtime-time">{formatTime(log.createdAt)}</span>
                    </div>
                    {log.preview && <p className="activity-preview">«{log.preview}»</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel-card" aria-labelledby="presence-heading">
            <div className="panel-header">
              <div>
                <h2 id="presence-heading">Пользователи онлайн</h2>
                <span className="chart-subtitle">
                  {isAdmin
                    ? `Активных пользователей: ${onlineUsers.length}`
                    : 'Подробный список онлайн-сессий доступен только администраторам'}
                </span>
              </div>
            </div>

            {isAdmin ? (
              <div className="dashboard-stack">
                <div>
                  <h3>Сейчас в сети</h3>
                  {onlineUsers.length === 0 ? (
                    <p className="page-subtitle">Нет активных подключений.</p>
                  ) : (
                    <ul className="presence-list">
                      {onlineUsers.map((user) => (
                        <li key={user.id} className="presence-item">
                          <span className="post-metric-item">
                            <span className="presence-dot" aria-hidden="true" />
                            <strong>{user.email}</strong>
                            <span className={`nav-role-badge role-${user.role}`}>{user.role}</span>
                          </span>
                          <span className="realtime-time">вкладок: {user.sessionsCount}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3>Последние подключения</h3>
                  {presenceLog.length === 0 ? (
                    <p className="page-subtitle">Событий входа/выхода пока нет.</p>
                  ) : (
                    <ul className="presence-list">
                      {presenceLog.map((item) => (
                        <li key={item.id} className={`presence-item presence-${item.type}`}>
                          <span>
                            {item.type === 'connect' ? 'Вошёл' : 'Вышел'}:{' '}
                            <strong>{item.user.email}</strong>
                          </span>
                          <span className="realtime-time">{formatTime(item.timestamp)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <p className="page-subtitle">
                Ваша роль: <strong>{currentUser.role}</strong>. Вы получаете обновления ленты и
                журнала событий в реальном времени.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default ActivityPage;
