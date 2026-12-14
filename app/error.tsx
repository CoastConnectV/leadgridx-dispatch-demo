"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-line bg-foam p-8">
      <p className="text-sm font-semibold text-coral">Something on this screen failed.</p>
      <p className="mt-2 text-sm text-ink-soft">The sample day is still in this browser. Try the screen again.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-full bg-gulf-deep px-4 py-2 text-sm font-semibold text-white"
      >
        Try again
      </button>
    </div>
  );
}
