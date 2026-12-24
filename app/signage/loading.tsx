export default function SignageLoading() {
  return (
    <div className="h-screen w-screen bg-black flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-display-ring" />
        <p className="text-sm text-white/50">Loading signage...</p>
      </div>
    </div>
  );
}
