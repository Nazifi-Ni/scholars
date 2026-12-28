import { useRouterState } from "@tanstack/react-router";

/**
 * Lightweight, non-blocking top progress bar shown only during active route transitions.
 * Replaces the previous 1.2s artificial blocking splash screen so pages render immediately.
 */
export function GlobalLoadingScreen() {
  const isRouting = useRouterState({ select: (s) => s.status === "pending" });

  if (!isRouting) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[100] h-1 bg-transparent overflow-hidden pointer-events-none"
      role="progressbar"
      aria-label="Loading page"
    >
      <div className="h-full w-1/2 bg-gradient-to-r from-emerald-500 via-secondary to-indigo-500 animate-[sc-progress_1.1s_ease-in-out_infinite] rounded-r-full shadow-sm" />
      <style>{`
        @keyframes sc-progress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}</style>
    </div>
  );
}
