import Navbar from './Navbar';
import Footer from './Footer';
import ToastBanner from '../ui/ToastBanner';

function Layout({
  currentUser,
  socketConnected,
  bookmarksCount,
  activityCount,
  theme,
  onToggleTheme,
  onLogout,
  notice,
  children,
}) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Перейти к основному контенту
      </a>

      <Navbar
        currentUser={currentUser}
        socketConnected={socketConnected}
        bookmarksCount={bookmarksCount}
        activityCount={activityCount}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
      />

      <main id="main-content" className="main-content">
        <div className="container">
          <ToastBanner notice={notice} />
          {children}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Layout;
