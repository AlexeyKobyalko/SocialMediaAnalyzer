import { Link } from 'react-router-dom';
import Button from '../ui/Button';
import Icon from '../ui/Icon';

const CURRENT_YEAR = new Date().getFullYear();

function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="site-footer" itemScope itemType="https://schema.org/WPFooter">
      <div className="container footer-inner">
        <div className="footer-top">
          <div className="footer-brand">
            <strong>SocialMediaAnalyzer</strong>
            <p>Мониторинг, анализ тональности, ER-метрики и realtime-аудит публикаций.</p>
          </div>

          <nav className="footer-nav" aria-label="Навигация в подвале">
            <Link to="/">Аналитика</Link>
            <Link to="/bookmarks">Отслеживаемые</Link>
            <Link to="/activity">Активность</Link>
            <Link to="/auth">Аккаунт</Link>
          </nav>

          <Button variant="ghost" size="sm" onClick={scrollToTop} aria-label="Прокрутить наверх">
            <Icon name="arrow-up" size="sm" />
            Наверх
          </Button>
        </div>

        <div className="footer-bottom">
          <span>© {CURRENT_YEAR} SocialMediaAnalyzer · ИТиВП Курсовой проект</span>
          <span>React · Express · Socket.IO · PostgreSQL · MongoDB</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
