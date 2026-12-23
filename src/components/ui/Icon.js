const paths = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warning: 'M12 4 2.8 20h18.4z M12 10v4.5 M12 17.2h.1',
};

/** آیکون خطی کنار متن؛ رنگش را از متن می‌گیرد. */
export default function Icon({ name, className = '' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={'shrink-0 ' + className}>
      <path d={paths[name]} />
    </svg>
  );
}
