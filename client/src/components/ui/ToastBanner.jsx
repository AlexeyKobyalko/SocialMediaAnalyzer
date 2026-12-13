function ToastBanner({ notice }) {
  if (!notice) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`toast-banner ${notice.isError ? 'toast-error' : 'toast-success'}`}
    >
      {notice.message}
    </div>
  );
}

export default ToastBanner;
