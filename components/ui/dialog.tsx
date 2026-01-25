import * as React from "react"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"

const Dialog = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { open?: boolean }
>(({ className, open, ...props }, ref) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />

      {/* Dialog */}
      <div
        ref={ref}
        className={cn(
          "relative z-50 w-full max-w-6xl max-h-[90vh] overflow-y-auto bg-slate-900 rounded-xl border border-white/20 shadow-2xl mx-4",
          className
        )}
        {...props}
      />
    </div>
  );
})
Dialog.displayName = "Dialog"

const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6", className)} {...props} />
))
DialogContent.displayName = "DialogContent"

export { Dialog, DialogContent }
