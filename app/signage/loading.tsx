export default function SignageLoading() {
  return (
    <div className="h-screen w-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-mango" />
        <p className="text-sm text-muted-foreground">Loading signage...</p>
      </div>
    </div>
  );
}
