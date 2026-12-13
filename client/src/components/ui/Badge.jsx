function Badge({ children, variant = 'platform', className = '', ...rest }) {
  return (
    <span className={`pill-badge badge-${variant}${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </span>
  );
}

export default Badge;
