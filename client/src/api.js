import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      sessionStorage.removeItem('token');
      window.dispatchEvent(new Event('sma:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const fetchPosts = (search) => {
  const params = {};
  if (search && search.trim()) {
    params.search = search.trim();
  }
  return api.get('/posts', { params });
};

export const exportPosts = (params = {}) => {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleanParams[key] = value;
    }
  }
  return api.get('/posts/export', { params: cleanParams, responseType: 'blob' });
};

export const analyzePostSentiment = (text) => api.post('/posts/analyze', { text });
export const createPost = (postData) => api.post('/posts', postData);
export const updatePost = (id, postData) => api.put(`/posts/${id}`, postData);
export const deletePost = (id) => api.delete(`/posts/${id}`);
export const clearSimulatedPosts = () => api.delete('/posts/simulated');

export const addComment = (postId, commentData) =>
  api.post(`/posts/${postId}/comments`, commentData);
export const updateComment = (postId, commentId, commentData) =>
  api.put(`/posts/${postId}/comments/${commentId}`, commentData);
export const updateCommentLikes = (postId, commentId, payload = { delta: 1 }) =>
  api.patch(`/posts/${postId}/comments/${commentId}/likes`, payload);
export const deleteComment = (postId, commentId) =>
  api.delete(`/posts/${postId}/comments/${commentId}`);

export const login = (credentials) => api.post('/auth/login', credentials);
export const register = (userData) => api.post('/auth/register', userData);
export const getProfile = () => api.get('/auth/profile');
export const fetchUsers = () => api.get('/users');
export const updateUser = (id, payload) => api.patch(`/users/${id}`, payload);
export const deleteUser = (id) => api.delete(`/users/${id}`);
export const fetchActivityLogs = (limit = 50) =>
  api.get('/activity', { params: { limit } });

export const fetchWorkspace = () => api.get('/workspace');
export const toggleWorkspaceBookmark = (postId) =>
  api.post('/workspace/bookmarks/toggle', { postId });
export const createWorkspacePreset = (presetData) =>
  api.post('/workspace/presets', presetData);
export const deleteWorkspacePreset = (presetId) =>
  api.delete(`/workspace/presets/${presetId}`);

export default api;
