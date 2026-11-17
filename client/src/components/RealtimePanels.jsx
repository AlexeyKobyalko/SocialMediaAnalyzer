function formatTime(value) {
    if (!value) return '';
    return new Date(value).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

function RealtimePanels({
    openPanel,
    onClose,
    isAdmin,
    onlineUsers,
    presenceLog,
    activityLogs
}) {
    if (!openPanel) {
        return null;
    }

    if (openPanel === 'online' && isAdmin) {
        return (
            <section className="panel-card realtime-drawer">
                <div className="realtime-drawer-header">
                    <div>
                        <h2>Мониторинг пользователей онлайн</h2>
                        <p className="realtime-drawer-sub">
                            Видно только администраторам · подключено: {onlineUsers.length}
                        </p>
                    </div>
                    <button type="button" className="btn btn-ghost btn-drawer-close" onClick={onClose}>
                        Закрыть
                    </button>
                </div>

                <div className="realtime-drawer-grid">
                    <div className="realtime-subblock">
                        <h3>Сейчас в сети</h3>
                        {onlineUsers.length === 0 ? (
                            <p className="realtime-empty">Нет активных подключений</p>
                        ) : (
                            <ul className="presence-list">
                                {onlineUsers.map((user) => (
                                    <li key={user.id} className="presence-item">
                                        <div className="presence-user-meta">
                                            <span className="presence-dot"></span>
                                            <span className="presence-email">{user.email}</span>
                                            <span className={`nav-role-badge role-${user.role}`}>
                                                {user.role}
                                            </span>
                                        </div>
                                        <span className="presence-sessions">
                                            вкладок: {user.sessionsCount}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="realtime-subblock">
                        <h3>Последние входы и выходы</h3>
                        {presenceLog.length === 0 ? (
                            <p className="realtime-empty">Пока нет событий подключения</p>
                        ) : (
                            <ul className="presence-events-list">
                                {presenceLog.map((item) => (
                                    <li
                                        key={item.id}
                                        className={`presence-event-item presence-${item.type}`}
                                    >
                                        <span>
                                            {item.type === 'connect' ? 'Вошёл' : 'Вышел'}:{' '}
                                            <strong>{item.user.email}</strong> ({item.user.role})
                                        </span>
                                        <span className="realtime-time">{formatTime(item.timestamp)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </section>
        );
    }

    if (openPanel === 'activity') {
        return (
            <section className="panel-card realtime-drawer">
                <div className="realtime-drawer-header">
                    <div>
                        <h2>История изменений (MongoDB)</h2>
                        <p className="realtime-drawer-sub">
                            Создание, редактирование и удаление постов и комментариев в реальном времени
                        </p>
                    </div>
                    <button type="button" className="btn btn-ghost btn-drawer-close" onClick={onClose}>
                        Закрыть
                    </button>
                </div>

                {activityLogs.length === 0 ? (
                    <p className="realtime-empty">История изменений пока пуста</p>
                ) : (
                    <ul className="activity-log-list">
                        {activityLogs.map((log) => (
                            <li key={log.id || log._id} className="activity-log-item">
                                <div className="activity-log-top">
                                    <span className={`activity-badge activity-${log.action}`}>
                                        {log.entityType === 'post' ? 'Пост' : 'Комментарий'}
                                    </span>
                                    <span className="activity-summary">{log.summary}</span>
                                    <span className="realtime-time">{formatTime(log.createdAt)}</span>
                                </div>
                                {log.preview && (
                                    <p className="activity-preview">«{log.preview}»</p>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        );
    }

    return null;
}

export default RealtimePanels;
