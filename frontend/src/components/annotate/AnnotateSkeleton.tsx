export function AnnotateSkeleton() {
  return (
    <div className="absolute inset-0 z-20 bg-[#FAFAFA] flex flex-col items-center justify-center p-6" role="status" aria-label="Loading page" aria-live="polite">
      {/* Warm spinner */}
      <div className="mb-6">
        <svg
          className="w-16 h-16 text-[#D9A574] animate-spin"
          style={{ animationDuration: '2s' }}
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

      {/* Friendly status message */}
      <p className="text-lg font-medium text-[#4A4A4A] mb-2">
        Capturing your snapshot...
      </p>

      {/* Helpful subtext */}
      <p className="text-sm text-[#7A7A7A]">
        This usually takes 5–10 seconds
      </p>
    </div>
  );
}
