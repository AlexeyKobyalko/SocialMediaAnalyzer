import { useState, useEffect, useCallback, useRef } from 'react';
import PostList from './components/PostList';
import AuthPage from './components/AuthPage';
import RealtimePanels from './components/RealtimePanels';
import { getProfile, fetchActivityLogs } from './api';
import { createRealtimeSocket } from './socket';
import './App.css';

const EMPTY_EDIT_STATE = { posts: {}, comments: {} };

function App() {
    const [currentUser, setCurrentUser] = useState(null);
    const [currentView, setCurrentView] = useState('dashboard');

    const [socket, setSocket] = useState(null);
    const [socketConnected, setSocketConnected] = useState(false);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [presenceLog, setPresenceLog] = useState([]);
    const [activityLogs, setActivityLogs] = useState([]);
    const [editState, setEditState] = useState(EMPTY_EDIT_STATE);
    const [openPanel, setOpenPanel] = useState(null);
    const [realtimeNotice, setRealtimeNotice] = useState(null);

    const toastTimerRef = useRef(null);

    const showRealtimeNotice = useCallback((message, isError = false) => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
        setRealtimeNotice({ message, isError });
        toastTimerRef.current = setTimeout(() => {
            setRealtimeNotice(null);
        }, 4000);
    }, []);

    useEffect(() => {
        const token = sessionStorage.getItem('token');
        if (token) {
            getProfile()
                .then((res) => setCurrentUser(res.data))
                .catch(() => {
                    sessionStorage.removeItem('token');
                    setCurrentUser(null);
                });
        }

        const handleUnauthorized = () => {
            setCurrentUser(null);
            setSocket(null);
            setSocketConnected(false);
            setOnlineUsers([]);
            setPresenceLog([]);
            setActivityLogs([]);
            setEditState(EMPTY_EDIT_STATE);
            setOpenPanel(null);
            showRealtimeNotice('Сессия истекла, войдите в аккаунт заново', true);
        };

        window.addEventListener('sma:unauthorized', handleUnauthorized);

        return () => {
            window.removeEventListener('sma:unauthorized', handleUnauthorized);
            if (toastTimerRef.current) {
                clearTimeout(toastTimerRef.current);
            }
        };
    }, [showRealtimeNotice]);

    useEffect(() => {
        if (!currentUser) {
            setSocket(null);
            setSocketConnected(false);
            setOnlineUsers([]);
            setPresenceLog([]);
            setActivityLogs([]);
            setEditState(EMPTY_EDIT_STATE);
            setOpenPanel(null);
            return;
        }

        const token = sessionStorage.getItem('token');
        if (!token) return;

        fetchActivityLogs(50)
            .then((res) => setActivityLogs(res.data))
            .catch(() => {});

        const clientSocket = createRealtimeSocket(token);
        setSocket(clientSocket);

        clientSocket.on('connect', () => {
            setSocketConnected(true);
        });

        clientSocket.on('disconnect', () => {
            setSocketConnected(false);
        });

        clientSocket.on('edit:state', (nextState) => {
            setEditState(nextState || EMPTY_EDIT_STATE);
        });

        clientSocket.on('presence:list', (users) => {
            setOnlineUsers(Array.isArray(users) ? users : []);
        });

        clientSocket.on('presence:notification', (event) => {
            if (!event?.user) return;
            const item = {
                ...event,
                id: `${event.timestamp}-${event.user.id}-${event.type}`
            };
            setPresenceLog((prev) => [item, ...prev].slice(0, 20));
            const label = event.type === 'connect' ? 'Подключился' : 'Отключился';
            showRealtimeNotice(`${label}: ${event.user.email} (${event.user.role})`);
        });

        clientSocket.on('activity:new', (log) => {
            if (!log) return;
            const logId = log.id || log._id;
            setActivityLogs((prev) => {
                if (prev.some((existing) => (existing.id || existing._id) === logId)) {
                    return prev;
                }
                return [log, ...prev].slice(0, 50);
            });
            showRealtimeNotice(log.summary);
        });

        clientSocket.on('edit:rejected', (payload) => {
            if (!payload) return;
            showRealtimeNotice(
                `Занято: сейчас редактирует ${payload.lockedBy}`,
                true
            );
        });

        clientSocket.connect();

        return () => {
            clientSocket.disconnect();
        };
    }, [currentUser, showRealtimeNotice]);

    const handleLogout = () => {
        sessionStorage.removeItem('token');
        setCurrentUser(null);
        setSocket(null);
        setSocketConnected(false);
        setOnlineUsers([]);
        setPresenceLog([]);
        setActivityLogs([]);
        setEditState(EMPTY_EDIT_STATE);
        setOpenPanel(null);
    };

    const handleAuthSuccess = (user) => {
        setCurrentUser(user);
        setCurrentView('dashboard');
    };

    const togglePanel = (panel) => {
        setOpenPanel((prev) => (prev === panel ? null : panel));
    };

    if (currentView === 'auth') {
        return (
            <main className="app">
                <AuthPage
                    onAuthSuccess={handleAuthSuccess}
                    onBack={() => setCurrentView('dashboard')}
                />
            </main>
        );
    }

    const isAdmin = currentUser?.role === 'admin';

    return (
        <main className="app">
            <header className="main-navbar">
                <div className="navbar-left">
                    <span className="brand-tag">Analytics Hub</span>
                    <h1 className="navbar-logo">Social Media Analyzer</h1>
                </div>

                <div className="navbar-right">
                    {currentUser && (
                        <div className="realtime-nav-controls">
                            <span
                                className={`live-status-pill ${socketConnected ? 'is-online' : 'is-offline'}`}
                                title={socketConnected ? 'WebSocket подключен' : 'Переподключение...'}
                            >
                                <span className="live-dot"></span>
                                {socketConnected ? 'Live' : 'Offline'}
                            </span>

                            <button
                                type="button"
                                className={`btn-nav-toggle ${openPanel === 'activity' ? 'active' : ''}`}
                                onClick={() => togglePanel('activity')}
                            >
                                История ({activityLogs.length})
                            </button>

                            {isAdmin && (
                                <button
                                    type="button"
                                    className={`btn-nav-toggle ${openPanel === 'online' ? 'active' : ''}`}
                                    onClick={() => togglePanel('online')}
                                >
                                    Онлайн ({onlineUsers.length})
                                </button>
                            )}
                        </div>
                    )}

                    {currentUser ? (
                        <div className="nav-profile-pill">
                            <span className="nav-avatar">{currentUser.email[0].toUpperCase()}</span>
                            <div className="nav-user-details">
                                <span className="nav-user-email">{currentUser.email}</span>
                                <span className={`nav-role-badge role-${currentUser.role}`}>
                                    {currentUser.role}
                                </span>
                            </div>
                            <button type="button" className="btn-logout" onClick={handleLogout}>
                                Выйти
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            className="btn btn-lime"
                            onClick={() => setCurrentView('auth')}
                        >
                            Войти / Регистрация
                        </button>
                    )}
                </div>
            </header>

            {realtimeNotice && (
                <div
                    className={`toast-banner ${
                        realtimeNotice.isError ? 'toast-error' : 'toast-success'
                    }`}
                >
                    {realtimeNotice.message}
                </div>
            )}

            {currentUser && (
                <RealtimePanels
                    openPanel={openPanel}
                    onClose={() => setOpenPanel(null)}
                    isAdmin={isAdmin}
                    onlineUsers={onlineUsers}
                    presenceLog={presenceLog}
                    activityLogs={activityLogs}
                />
            )}

            <PostList
                currentUser={currentUser}
                socket={socket}
                editState={editState}
            />
        </main>
    );
}

export default App;
