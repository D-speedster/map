'use client';

export default function Button({ children, variant = 'primary', size = 'md', disabled, loading, onClick, type = 'button', className = '' }) {
  const base = 'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'border border-transparent bg-brand-600 text-white hover:bg-brand-700 focus:ring-plum-400',
    secondary: 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:ring-gray-400',
    // Outlined, so a delete button is never mistaken for the pink primary button
    danger: 'border border-red-300 bg-white text-red-700 hover:bg-red-50 focus:ring-red-500',
    ghost: 'border border-transparent text-gray-600 hover:bg-gray-100 focus:ring-gray-400',
    success: 'border border-transparent bg-green-600 text-white hover:bg-green-700 focus:ring-green-500',
    // Quiet versions for repeated row actions: one solid button per row makes a table too heavy
    'danger-subtle': 'border border-transparent text-red-700 hover:bg-red-50 focus:ring-red-400',
    'success-subtle': 'border border-transparent text-green-700 hover:bg-green-50 focus:ring-green-400',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading && (
        <svg className="animate-spin -mr-1 ml-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </button>
  );
}
