function EmptyState({ title, description, action = null }) {
  return (
    <div className="state-panel">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export default EmptyState;
