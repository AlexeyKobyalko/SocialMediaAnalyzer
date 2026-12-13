import { useState, useEffect, useRef, useCallback } from 'react';
import { PLATFORMS, SENTIMENTS } from '../../data/initialPosts';
import { parseTagsInput } from '../../utils/postFilters';
import { formatScore, getSentimentLabel } from '../../utils/formatters';
import { analyzePostSentiment } from '../../api';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Icon from '../ui/Icon';

const EMPTY_FORM = {
  text: '',
  platform: 'Telegram',
  sentiment: 'auto',
  likes: 0,
  views: 0,
  tagsInput: '',
};

function PostForm({
  editingPost,
  onSubmit,
  onCancel,
  onEditingTextTyping,
  analyzeFn = analyzePostSentiment,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [analysisPreview, setAnalysisPreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const onEditingTextTypingRef = useRef(onEditingTextTyping);

  useEffect(() => {
    onEditingTextTypingRef.current = onEditingTextTyping;
  }, [onEditingTextTyping]);

  const stopTypingSignal = useCallback(() => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      if (onEditingTextTypingRef.current) {
        onEditingTextTypingRef.current(false);
      }
    }
  }, []);

  useEffect(() => {
    stopTypingSignal();
    setAnalysisPreview(null);
    if (editingPost) {
      setForm({
        text: editingPost.text,
        platform: editingPost.platform,
        sentiment: editingPost.sentiment,
        likes: editingPost.likes,
        views: editingPost.views,
        tagsInput: Array.isArray(editingPost.tags) ? editingPost.tags.join(', ') : '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [editingPost, stopTypingSignal]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const triggerEditTyping = () => {
    if (!editingPost || !onEditingTextTyping) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onEditingTextTyping(true);
    }
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onEditingTextTyping(false);
    }, 1500);
  };

  const handleChange = (event) => {
    const { name, value, type } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) || 0 : value,
    }));
    if (name === 'text' && editingPost) {
      triggerEditTyping();
    }
  };

  const handleAnalyzeClick = async () => {
    const text = form.text.trim();
    if (!text) return;
    setAnalyzing(true);
    try {
      const response = await analyzeFn(text);
      const data = response.data || response;
      setAnalysisPreview(data);
      if (data.sentiment) {
        setForm((prev) => ({ ...prev, sentiment: data.sentiment }));
      }
    } catch {
      setAnalysisPreview({ error: 'Не удалось выполнить автоанализ текста' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const text = form.text.trim();
    if (!text) return;

    stopTypingSignal();
    onSubmit({
      text,
      platform: form.platform,
      sentiment: form.sentiment,
      likes: Number(form.likes) || 0,
      views: Number(form.views) || 0,
      tags: parseTagsInput(form.tagsInput),
    });

    if (!editingPost) {
      setForm(EMPTY_FORM);
      setAnalysisPreview(null);
    }
  };

  return (
    <section className="panel-card" aria-labelledby="post-form-heading">
      <div className="panel-header">
        <h2 id="post-form-heading">
          {editingPost ? 'Редактирование публикации' : 'Новая публикация'}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          disabled={!form.text.trim() || analyzing}
          onClick={handleAnalyzeClick}
        >
          <Icon name="sparkles" size="sm" />
          {analyzing ? 'Анализируем...' : 'Автоанализ тональности'}
        </Button>
      </div>

      <form className="dashboard-stack" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="post-text-input">Текст публикации</label>
          <textarea
            id="post-text-input"
            name="text"
            className="field-control"
            value={form.text}
            onChange={handleChange}
            rows={3}
            placeholder="Введите текст публикации для анализа тональности и метрик..."
            required
          />
        </div>

        {analysisPreview && !analysisPreview.error && (
          <div className="sentiment-preview-box" role="status" aria-live="polite">
            <Badge variant={`sentiment-${analysisPreview.sentiment}`}>
              {getSentimentLabel(analysisPreview.sentiment)}
            </Badge>
            <span>
              Индекс: <strong>{formatScore(analysisPreview.score)}</strong> · Уверенность:{' '}
              <strong>{Math.round((analysisPreview.confidence || 0) * 100)}%</strong>
            </span>
          </div>
        )}

        {analysisPreview?.error && (
          <div className="auth-page-error" role="alert">
            {analysisPreview.error}
          </div>
        )}

        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="post-platform-select">Платформа</label>
            <select
              id="post-platform-select"
              name="platform"
              className="field-control"
              value={form.platform}
              onChange={handleChange}
            >
              {PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="post-sentiment-select">Тональность</label>
            <select
              id="post-sentiment-select"
              name="sentiment"
              className="field-control"
              value={form.sentiment}
              onChange={handleChange}
            >
              <option value="auto">Определить автоматически</option>
              {SENTIMENTS.map((sentiment) => (
                <option key={sentiment} value={sentiment}>
                  {getSentimentLabel(sentiment)}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="post-likes-input">Лайки</label>
            <input
              id="post-likes-input"
              type="number"
              name="likes"
              className="field-control"
              min="0"
              value={form.likes}
              onChange={handleChange}
            />
          </div>

          <div className="field-group">
            <label htmlFor="post-views-input">Просмотры</label>
            <input
              id="post-views-input"
              type="number"
              name="views"
              className="field-control"
              min="0"
              value={form.views}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="post-tags-input">Теги (через запятую)</label>
          <input
            id="post-tags-input"
            type="text"
            name="tagsInput"
            className="field-control"
            value={form.tagsInput}
            onChange={handleChange}
            placeholder="Например: релиз, аналитика, скорость"
          />
        </div>

        <div className="form-actions">
          <Button type="submit" variant="primary">
            {editingPost ? 'Сохранить изменения' : 'Опубликовать'}
          </Button>
          {editingPost && (
            <Button
              variant="ghost"
              onClick={() => {
                stopTypingSignal();
                onCancel();
              }}
            >
              Отмена
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

export default PostForm;
