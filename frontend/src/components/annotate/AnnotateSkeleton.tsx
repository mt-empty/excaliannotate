export function AnnotateSkeleton() {
  return (
    <div className="absolute inset-0 z-20 bg-white flex flex-col items-center justify-center p-6" role="status" aria-label="Loading page">
      {/* Animated spinner */}
      <div className="mb-6">
        <svg
          className="w-16 h-16 text-blue-500 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
      </div>

      {/* Primary status message */}
      <p className="text-lg font-medium text-gray-900 mb-2">
        Capturing snapshot...
      </p>

      {/* Secondary status / estimate */}
      <p className="text-sm text-gray-500">
        This usually takes 5–10 seconds
      </p>

      {/* Subtle skeleton elements below (faded) */}
      <div className="mt-12 w-full max-w-2xl space-y-4">
        <div className="h-6 bg-gray-200 rounded-lg opacity-40 animate-pulse" />
        <div className="h-4 bg-gray-200 rounded-lg opacity-40 animate-pulse w-2/3" />
        
        <div className="mt-6 space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className={`h-3 bg-gray-200 rounded opacity-40 animate-pulse ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
