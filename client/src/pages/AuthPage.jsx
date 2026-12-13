import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, register } from '../api';
import Button from '../components/ui/Button';

function AuthPage({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegisterMode) {
        await register({ email, password, role });
      }

      const res = await login({ email, password });
      sessionStorage.setItem('token', res.data.token);
      onAuthSuccess(res.data.user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Произошла ошибка при аутентификации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page-wrapper" aria-labelledby="auth-heading">
      <div className="auth-page-card">
        <Link to="/" className="btn btn-ghost btn-sm">
          ← Назад к аналитике
        </Link>

        <div className="auth-page-header">
          <span className="brand-tag">SMA Security</span>
          <h1 id="auth-heading">
            {isRegisterMode ? 'Создание учётной записи' : 'Вход в аккаунт'}
          </h1>
          <p>
            {isRegisterMode
              ? 'Выберите роль для управления доступом к функциям платформы'
              : 'Введите учётные данные для синхронизации закладок и работы с API'}
          </p>
        </div>

        <div className="auth-mode-switch" role="tablist" aria-label="Режим аутентификации">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegisterMode}
            className={`switch-btn ${!isRegisterMode ? 'active' : ''}`}
            onClick={() => {
              setIsRegisterMode(false);
              setError(null);
            }}
          >
            Войти
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegisterMode}
            className={`switch-btn ${isRegisterMode ? 'active' : ''}`}
            onClick={() => {
              setIsRegisterMode(true);
              setError(null);
            }}
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-page-form">
          <div className="field-group">
            <label htmlFor="auth-email-input">Email</label>
            <input
              id="auth-email-input"
              type="email"
              className="field-control"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password-input">Пароль</label>
            <input
              id="auth-password-input"
              type="password"
              className="field-control"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegisterMode && (
            <div className="field-group">
              <label htmlFor="auth-role-select">Роль в системе</label>
              <select
                id="auth-role-select"
                className="field-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="admin">Администратор (Полный CRUD + онлайн-мониторинг)</option>
                <option value="user">Пользователь (Аналитика, закладки и пресеты)</option>
              </select>
            </div>
          )}

          {error && (
            <div className="auth-page-error" role="alert">
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" className="auth-submit-btn" disabled={loading}>
            {loading
              ? 'Обработка...'
              : isRegisterMode
                ? 'Зарегистрироваться и войти'
                : 'Войти в систему'}
          </Button>
        </form>
      </div>
    </section>
  );
}

export default AuthPage;
