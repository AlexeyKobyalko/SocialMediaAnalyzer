import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import * as Sentry from '@sentry/react';
import './index.css';
import App from './App.jsx';
import { initErrorTracking, initYandexMetrika } from './utils/monitoring';

initErrorTracking();
initYandexMetrika();

function ErrorFallback() {
  return (
    <main className="container not-found-section">
      <h1>Произошла непредвиденная ошибка</h1>
      <p className="page-subtitle">
        Событие отправлено в систему мониторинга. Обновите страницу, чтобы продолжить работу.
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => window.location.reload()}
      >
        Обновить страницу
      </button>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<ErrorFallback />}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Sentry.ErrorBoundary>
  </StrictMode>
);
