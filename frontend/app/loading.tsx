export default function Loading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#F7F6F2]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-6 h-6 bg-[#FCCF00] animate-pulse" />
        <span className="font-mono text-xs uppercase tracking-widest text-[#5A6068]">
          Loading…
        </span>
      </div>
    </div>
  );
}
