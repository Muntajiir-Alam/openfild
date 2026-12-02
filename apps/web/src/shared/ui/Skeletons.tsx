export function SceneBoardSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-28 rounded-2xl border border-[#E6EBE8] bg-white p-5" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-96 rounded-2xl border border-[#E6EBE8] bg-white p-4"
          >
            <div className="h-44 rounded-xl bg-gray-200" />
            <div className="mt-4 h-4 w-1/3 rounded bg-gray-200" />
            <div className="mt-2 h-14 rounded-xl bg-gray-100" />
            <div className="mt-2 h-14 rounded-xl bg-gray-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white p-4 shadow-sm"
        >
          <div className="aspect-video w-full rounded-xl bg-gray-200" />
          <div className="mt-3 h-4 w-1/2 rounded bg-gray-200" />
          <div className="mt-2 h-3 w-3/4 rounded bg-gray-100" />
          <div className="mt-4 flex gap-2">
            <div className="h-8 flex-1 rounded-full bg-gray-200" />
            <div className="h-8 w-8 rounded-full bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
