import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <section className="not-found-section" aria-labelledby="not-found-title">
      <span className="not-found-code">404</span>
      <h1 id="not-found-title">Страница не найдена</h1>
      <p className="page-subtitle">
        Запрашиваемый маршрут не существует. Вернитесь на главную панель аналитики.
      </p>
      <Link to="/" className="btn btn-primary">
        На главную
      </Link>
    </section>
  );
}

export default NotFoundPage;
