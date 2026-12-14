import { useState, useEffect, useCallback, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/layout/Layout';
import PostDetailModal from './components/features/PostDetailModal';
import DashboardPage from './pages/DashboardPage';
import BookmarksPage from './pages/BookmarksPage';
import ActivityPage from './pages/ActivityPage';
import UsersPage from './pages/UsersPage';
import AuthPage from './pages/AuthPage';
import NotFoundPage from './pages/NotFoundPage';
import { useTheme } from './hooks/useTheme';
import { useDebounce } from './hooks/useDebounce';
import { useWorkspace } from './hooks/useWorkspace';
import { trackPageView } from './utils/monitoring';
import {
  getProfile,
  fetchActivityLogs,
  fetchPosts,
  createPost,
  updatePost,
  deletePost,
  clearSimulatedPosts,
  addComment,
  updateComment,
  updateCommentLikes,
  deleteComment,
} from './api';
import { createRealtimeSocket } from './socket';

const EMPTY_EDIT_STATE = { posts: {}, comments: {} };
const DEFAULT_FILTERS = {
  platform: 'all',
  sentiment: 'all',
  tag: '',
  sortBy: 'id',
};

function App() {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [currentUser, setCurrentUser] = useState(null);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [presenceLog, setPresenceLog] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [editState, setEditState] = useState(EMPTY_EDIT_STATE);
  const [notice, setNotice] = useState(null);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [editingPost, setEditingPost] = useState(null);
  const [detailPostId, setDetailPostId] = useState(null);

  const debouncedSearch = useDebounce(searchInput, 450);
  const debouncedSearchRef = useRef(debouncedSearch);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    debouncedSearchRef.current = debouncedSearch;
  }, [debouncedSearch]);

  const showNotice = useCallback((message, isError = false) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setNotice({ message, isError });
    toastTimerRef.current = setTimeout(() => {
      setNotice(null);
    }, 4000);
  }, []);

  const {
    bookmarks,
    filterPresets,
    toggleBookmark,
    savePreset,
    removePreset,
  } = useWorkspace(currentUser, showNotice);

  const loadPosts = useCallback(async (searchQuery) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchPosts(searchQuery);
      setPosts(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.response?.data?.error || 'Не удалось загрузить данные с сервера');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(debouncedSearch);
  }, [debouncedSearch, loadPosts]);

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  useEffect(() => {
    document.title = `SocialMediaAnalyzer (${posts.length})`;
  }, [posts.length]);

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
      setOnlineUsers([]);
      setPresenceLog([]);
      setActivityLogs([]);
      setEditState(EMPTY_EDIT_STATE);
      setEditingPost(null);
      showNotice('Сессия истекла или аккаунт недоступен, войдите заново', true);
    };

    window.addEventListener('sma:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('sma:unauthorized', handleUnauthorized);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [showNotice]);

  const currentUserId = currentUser?.id ?? null;

  useEffect(() => {
    const token = currentUserId ? sessionStorage.getItem('token') : null;

    if (!currentUserId) {
      setOnlineUsers([]);
      setPresenceLog([]);
      setActivityLogs([]);
      setEditState(EMPTY_EDIT_STATE);
    } else if (token) {
      fetchActivityLogs(50)
        .then((res) => setActivityLogs(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    }

    const clientSocket = createRealtimeSocket(token || null);
    setSocket(clientSocket);

    clientSocket.on('connect', () => setSocketConnected(true));
    clientSocket.on('disconnect', () => setSocketConnected(false));

    clientSocket.on('posts:changed', (payload) => {
      if (!payload) return;
      const { action, post, postId } = payload;
      if (action === 'create' && post) {
        const activeQuery = debouncedSearchRef.current.trim().toLowerCase();
        if (activeQuery && !String(post.text || '').toLowerCase().includes(activeQuery)) {
          return;
        }
        setPosts((prev) => {
          if (prev.some((item) => item.id === post.id)) {
            return prev.map((item) => (item.id === post.id ? post : item));
          }
          return [post, ...prev];
        });
      } else if (action === 'update' && post) {
        setPosts((prev) => prev.map((item) => (item.id === post.id ? post : item)));
      } else if (action === 'delete' && postId) {
        setPosts((prev) => prev.filter((item) => item.id !== postId));
        setEditingPost((prev) => (prev?.id === postId ? null : prev));
        setDetailPostId((prev) => (prev === postId ? null : prev));
      }
    });

    clientSocket.on('posts:bulk-deleted', (payload) => {
      if (!payload || !Array.isArray(payload.deletedIds)) return;
      const deletedSet = new Set(payload.deletedIds.map((id) => String(id)));
      if (deletedSet.size === 0) return;
      setPosts((prev) => prev.filter((item) => !deletedSet.has(String(item.id))));
      setEditingPost((prev) => (prev && deletedSet.has(String(prev.id)) ? null : prev));
      setDetailPostId((prev) => (prev && deletedSet.has(String(prev)) ? null : prev));
    });

    if (currentUserId) {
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
          id: `${event.timestamp}-${event.user.id}-${event.type}`,
        };
        setPresenceLog((prev) => [item, ...prev].slice(0, 20));
        const label = event.type === 'connect' ? 'Подключился' : 'Отключился';
        showNotice(`${label}: ${event.user.email} (${event.user.role})`);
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
        showNotice(log.summary);
      });
      clientSocket.on('edit:rejected', (payload) => {
        if (!payload) return;
        if (payload.entityType === 'post') {
          setEditingPost((prev) => (prev?.id === payload.postId ? null : prev));
        }
        showNotice(`Занято: сейчас редактирует ${payload.lockedBy}`, true);
      });
      clientSocket.on('user:updated', (payload) => {
        if (!payload) return;
        setCurrentUser((prev) => (prev ? { ...prev, ...payload } : prev));
        if (payload.role !== 'admin') {
          setEditingPost(null);
          setOnlineUsers([]);
          setPresenceLog([]);
        }
        showNotice('Данные вашего аккаунта обновлены администратором');
      });
      clientSocket.on('user:deleted', (payload) => {
        sessionStorage.removeItem('token');
        setCurrentUser(null);
        setEditingPost(null);
        showNotice(payload?.message || 'Ваш аккаунт был удалён администратором', true);
      });
    }

    clientSocket.connect();

    return () => {
      clientSocket.disconnect();
    };
  }, [currentUserId, showNotice]);

  const replacePostInState = (updatedPost) => {
    setPosts((prev) => prev.map((post) => (post.id === updatedPost.id ? updatedPost : post)));
  };

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    setCurrentUser(null);
    setEditingPost(null);
    showNotice('Вы вышли из аккаунта');
  };

  const handleStartEditPost = (post) => {
    const lock = editState?.posts?.[post.id];
    if (lock && lock.adminId !== currentUser?.id) {
      showNotice(`Пост сейчас редактируется админом ${lock.adminEmail}`, true);
      return;
    }
    if (editingPost && editingPost.id !== post.id) {
      socket?.emit('post:edit:stop', { postId: editingPost.id });
    }
    setEditingPost(post);
    socket?.emit('post:edit:start', { postId: post.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEditPost = () => {
    if (editingPost) {
      socket?.emit('post:edit:stop', { postId: editingPost.id });
    }
    setEditingPost(null);
  };

  const handlePostTyping = useCallback(
    (isTyping) => {
      if (!editingPost) return;
      socket?.emit('post:edit:typing', { postId: editingPost.id, isTyping });
    },
    [editingPost, socket]
  );

  const handleSubmitPost = async (formData) => {
    if (editingPost) {
      const previous = [...posts];
      const targetId = editingPost.id;
      setPosts((prev) =>
        prev.map((post) => (post.id === targetId ? { ...post, ...formData } : post))
      );
      socket?.emit('post:edit:stop', { postId: targetId });
      setEditingPost(null);

      try {
        const res = await updatePost(targetId, formData);
        replacePostInState(res.data);
        showNotice('Публикация обновлена');
      } catch (err) {
        setPosts(previous);
        showNotice(err.response?.data?.error || 'Ошибка обновления публикации', true);
      }
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      ...formData,
      sentiment: formData.sentiment === 'auto' ? 'neutral' : formData.sentiment,
      tags: formData.tags || [],
      comments: [],
      source: 'manual',
      createdAt: new Date().toISOString(),
    };
    setPosts((prev) => [optimistic, ...prev]);

    try {
      const res = await createPost(formData);
      const created = res.data;
      setPosts((prev) => {
        const hasReal = prev.some((item) => item.id === created.id);
        if (hasReal) {
          return prev
            .filter((item) => item.id !== tempId)
            .map((item) => (item.id === created.id ? created : item));
        }
        return prev.map((item) => (item.id === tempId ? created : item));
      });
      showNotice('Публикация добавлена');
    } catch (err) {
      setPosts((prev) => prev.filter((item) => item.id !== tempId));
      showNotice(err.response?.data?.error || 'Ошибка создания публикации', true);
    }
  };

  const handleDeletePost = async (id) => {
    const previous = [...posts];
    setPosts((prev) => prev.filter((item) => item.id !== id));
    if (editingPost?.id === id) {
      socket?.emit('post:edit:stop', { postId: id });
      setEditingPost(null);
    }
    if (detailPostId === id) {
      setDetailPostId(null);
    }

    try {
      await deletePost(id);
      showNotice('Публикация удалена');
    } catch (err) {
      setPosts(previous);
      showNotice(err.response?.data?.error || 'Не удалось удалить публикацию', true);
    }
  };

  const handleClearSimulatedPosts = async () => {
    try {
      const res = await clearSimulatedPosts();
      const deletedSet = new Set((res.data?.deletedIds || []).map((id) => String(id)));
      if (deletedSet.size > 0) {
        setPosts((prev) => prev.filter((item) => !deletedSet.has(String(item.id))));
        setEditingPost((prev) => (prev && deletedSet.has(String(prev.id)) ? null : prev));
        setDetailPostId((prev) => (prev && deletedSet.has(String(prev)) ? null : prev));
      }
      showNotice(res.data?.message || 'Симулированные публикации очищены');
    } catch (err) {
      showNotice(err.response?.data?.error || 'Не удалось очистить симулированные публикации', true);
    }
  };

  const handleAddComment = async (postId, payload) => {
    try {
      const res = await addComment(postId, payload);
      replacePostInState(res.data.post);
      showNotice('Комментарий добавлен');
      return true;
    } catch (err) {
      showNotice(err.response?.data?.error || 'Не удалось добавить комментарий', true);
      return false;
    }
  };

  const handleUpdateComment = async (postId, commentId, payload) => {
    try {
      const res = await updateComment(postId, commentId, payload);
      replacePostInState(res.data.post);
      showNotice('Комментарий обновлён');
      return true;
    } catch (err) {
      showNotice(err.response?.data?.error || 'Не удалось обновить комментарий', true);
      return false;
    }
  };

  const handleLikeComment = async (postId, commentId) => {
    try {
      const res = await updateCommentLikes(postId, commentId, { delta: 1 });
      replacePostInState(res.data.post);
    } catch (err) {
      showNotice(err.response?.data?.error || 'Не удалось обновить лайки', true);
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const res = await deleteComment(postId, commentId);
      replacePostInState(res.data.post);
      showNotice('Комментарий удалён');
    } catch (err) {
      showNotice(err.response?.data?.error || 'Не удалось удалить комментарий', true);
    }
  };

  const handleApplyPreset = (preset) => {
    setSearchInput(preset.search || '');
    setFilters({
      platform: preset.platform || 'all',
      sentiment: preset.sentiment || 'all',
      tag: preset.tag || '',
      sortBy: preset.sortBy || 'id',
    });
    showNotice(`Применён пресет «${preset.name}»`);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setFilters(DEFAULT_FILTERS);
  };

  const activeDetailPost = posts.find((post) => post.id === detailPostId) || null;

  return (
    <Layout
      currentUser={currentUser}
      socketConnected={socketConnected}
      bookmarksCount={bookmarks.length}
      activityCount={activityLogs.length}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
      notice={notice}
    >
      <Routes>
        <Route
          path="/"
          element={
            <DashboardPage
              posts={posts}
              loading={loading}
              error={error}
              onRetry={() => loadPosts(debouncedSearch)}
              currentUser={currentUser}
              editState={editState}
              editingPost={editingPost}
              onSubmitPost={handleSubmitPost}
              onStartEditPost={handleStartEditPost}
              onCancelEditPost={handleCancelEditPost}
              onPostTyping={handlePostTyping}
              onDeletePost={handleDeletePost}
              onClearSimulated={handleClearSimulatedPosts}
              searchInput={searchInput}
              onSearchChange={setSearchInput}
              filters={filters}
              onFiltersChange={setFilters}
              onResetFilters={handleResetFilters}
              bookmarks={bookmarks}
              onToggleBookmark={toggleBookmark}
              filterPresets={filterPresets}
              onSavePreset={savePreset}
              onApplyPreset={handleApplyPreset}
              onDeletePreset={removePreset}
              onOpenDetail={(post) => setDetailPostId(post.id)}
              onNotify={showNotice}
            />
          }
        />
        <Route
          path="/bookmarks"
          element={
            <BookmarksPage
              posts={posts}
              currentUser={currentUser}
              bookmarks={bookmarks}
              filterPresets={filterPresets}
              editState={editState}
              onToggleBookmark={toggleBookmark}
              onApplyPreset={handleApplyPreset}
              onDeletePreset={removePreset}
              onOpenDetail={(post) => setDetailPostId(post.id)}
              onStartEditPost={handleStartEditPost}
              onDeletePost={handleDeletePost}
              onNotify={showNotice}
            />
          }
        />
        <Route
          path="/activity"
          element={
            <ActivityPage
              currentUser={currentUser}
              socketConnected={socketConnected}
              activityLogs={activityLogs}
              onlineUsers={onlineUsers}
              presenceLog={presenceLog}
            />
          }
        />
        <Route
          path="/users"
          element={
            <UsersPage
              currentUser={currentUser}
              onlineUsers={onlineUsers}
              onNotify={showNotice}
              onSelfUpdated={(updated) =>
                setCurrentUser((prev) => (prev ? { ...prev, ...updated } : prev))
              }
            />
          }
        />
        <Route path="/auth" element={<AuthPage onAuthSuccess={setCurrentUser} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      <PostDetailModal
        post={activeDetailPost}
        onClose={() => setDetailPostId(null)}
        currentUser={currentUser}
        editState={editState}
        socket={socket}
        onAddComment={handleAddComment}
        onUpdateComment={handleUpdateComment}
        onLikeComment={handleLikeComment}
        onDeleteComment={handleDeleteComment}
      />
    </Layout>
  );
}

export default App;
