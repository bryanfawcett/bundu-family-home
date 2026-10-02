export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Sidebar skeleton */}
      <aside className="fixed top-0 left-0 h-full w-64 bg-white border-r border-slate-200 hidden lg:block">
        <div className="p-6 border-b border-slate-200">
          <div className="h-6 w-24 bg-slate-200 rounded animate-pulse" />
          <div className="h-3 w-32 bg-slate-100 rounded animate-pulse mt-2" />
        </div>
        <div className="p-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-11 bg-slate-100 rounded-lg animate-pulse"
            />
          ))}
        </div>
      </aside>

      {/* Main content skeleton */}
      <main className="lg:ml-64 min-h-screen">
        {/* Header skeleton */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200">
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
          </div>
        </header>

        {/* Cards skeleton */}
        <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 p-6"
              >
                <div className="h-4 w-24 bg-slate-200 rounded animate-pulse mb-3" />
                <div className="h-8 w-36 bg-slate-200 rounded animate-pulse" />
              </div>
            ))}
          </div>
          {/* Chart skeleton */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="h-6 w-48 bg-slate-200 rounded animate-pulse mb-4" />
            <div className="h-[300px] bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>
      </main>
    </div>
  );
}
