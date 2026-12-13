function Icon({ name, size = 'md', className = '' }) {
  const sizeClass = size === 'sm' ? 'icon icon-sm' : 'icon';
  return (
    <svg
      className={`${sizeClass}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`#icon-${name}`} />
    </svg>
  );
}

export default Icon;
