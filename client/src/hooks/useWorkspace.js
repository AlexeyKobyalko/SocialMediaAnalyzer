import { useState, useEffect, useCallback } from 'react';
import {
  fetchWorkspace,
  toggleWorkspaceBookmark,
  createWorkspacePreset,
  deleteWorkspacePreset,
} from '../api';

const BOOKMARKS_KEY = 'sma_guest_bookmarks';
const PRESETS_KEY = 'sma_guest_presets';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function useWorkspace(currentUser, onNotice) {
  const [bookmarks, setBookmarks] = useState(() => readStorage(BOOKMARKS_KEY, []));
  const [filterPresets, setFilterPresets] = useState(() => readStorage(PRESETS_KEY, []));
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      setBookmarks(readStorage(BOOKMARKS_KEY, []));
      setFilterPresets(readStorage(PRESETS_KEY, []));
      return;
    }

    let cancelled = false;
    setWorkspaceLoading(true);
    fetchWorkspace()
      .then((res) => {
        if (cancelled) return;
        setBookmarks(Array.isArray(res.data?.bookmarks) ? res.data.bookmarks : []);
        setFilterPresets(Array.isArray(res.data?.filterPresets) ? res.data.filterPresets : []);
      })
      .catch(() => {
        if (!cancelled) {
          onNotice?.('Не удалось загрузить закладки и пресеты с сервера', true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setWorkspaceLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, onNotice]);

  const toggleBookmark = useCallback(
    async (postId) => {
      if (!postId) return;

      if (!currentUser) {
        setBookmarks((prev) => {
          const exists = prev.includes(postId);
          const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
          writeStorage(BOOKMARKS_KEY, next);
          onNotice?.(exists ? 'Убрано из отслеживаемых (локально)' : 'Добавлено в отслеживаемые (локально)');
          return next;
        });
        return;
      }

      const previous = bookmarks;
      const exists = previous.includes(postId);
      const optimistic = exists
        ? previous.filter((id) => id !== postId)
        : [postId, ...previous];
      setBookmarks(optimistic);

      try {
        const res = await toggleWorkspaceBookmark(postId);
        setBookmarks(res.data.bookmarks || []);
        onNotice?.(res.data.bookmarked ? 'Пост добавлен в отслеживаемые' : 'Пост убран из отслеживаемых');
      } catch {
        setBookmarks(previous);
        onNotice?.('Не удалось обновить закладку на сервере', true);
      }
    },
    [bookmarks, currentUser, onNotice]
  );

  const savePreset = useCallback(
    async (presetData) => {
      const name = String(presetData?.name || '').trim();
      if (!name) return false;

      if (!currentUser) {
        const localPreset = {
          id: `local-${Date.now()}`,
          name: name.slice(0, 60),
          search: presetData.search || '',
          platform: presetData.platform || 'all',
          sentiment: presetData.sentiment || 'all',
          tag: presetData.tag || '',
          sortBy: presetData.sortBy || 'id',
          createdAt: new Date().toISOString(),
        };
        setFilterPresets((prev) => {
          const next = [localPreset, ...prev].slice(0, 20);
          writeStorage(PRESETS_KEY, next);
          return next;
        });
        onNotice?.(`Пресет «${localPreset.name}» сохранён локально`);
        return true;
      }

      try {
        const res = await createWorkspacePreset({ ...presetData, name });
        setFilterPresets(res.data.filterPresets || []);
        onNotice?.(`Пресет «${name}» сохранён в аккаунте`);
        return true;
      } catch (err) {
        onNotice?.(err.response?.data?.error || 'Не удалось сохранить пресет', true);
        return false;
      }
    },
    [currentUser, onNotice]
  );

  const removePreset = useCallback(
    async (presetId) => {
      if (!currentUser) {
        setFilterPresets((prev) => {
          const next = prev.filter((item) => item.id !== presetId);
          writeStorage(PRESETS_KEY, next);
          return next;
        });
        onNotice?.('Пресет удалён');
        return;
      }

      const previous = filterPresets;
      setFilterPresets((prev) => prev.filter((item) => item.id !== presetId));

      try {
        const res = await deleteWorkspacePreset(presetId);
        setFilterPresets(res.data.filterPresets || []);
        onNotice?.('Пресет удалён из аккаунта');
      } catch {
        setFilterPresets(previous);
        onNotice?.('Не удалось удалить пресет', true);
      }
    },
    [currentUser, filterPresets, onNotice]
  );

  return {
    bookmarks,
    filterPresets,
    workspaceLoading,
    toggleBookmark,
    savePreset,
    removePreset,
  };
}
