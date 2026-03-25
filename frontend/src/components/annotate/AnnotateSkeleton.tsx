export function AnnotateSkeleton() {
  return (
    <div className="absolute inset-0 z-10 bg-white animate-pulse p-6 space-y-4">
      <div className="h-8 bg-gray-200 rounded w-2/3" />
      <div className="h-4 bg-gray-200 rounded w-1/3" />
      <div className="space-y-2 pt-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className={`h-4 bg-gray-200 rounded ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />
        ))}
      </div>
      <div className="h-32 bg-gray-200 rounded" />
      <div className="space-y-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className={`h-4 bg-gray-200 rounded ${i % 3 === 2 ? 'w-1/2' : 'w-full'}`} />
        ))}
      </div>
    </div>
  );
}
