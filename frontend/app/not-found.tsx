import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center px-6 py-24 text-center bg-[#F7F6F2]">
      <span className="eyebrow-label mb-4">404 | Not Found</span>
      <h1 className="font-serif text-5xl md:text-6xl text-[#1D2023] mb-4">
        Page not found
      </h1>
      <p className="text-[#5A6068] max-w-md mb-8">
        The research paper, model card, case study, or page you requested does not exist or has been unpublished.
      </p>
      <Link
        href="/"
        className="inline-flex items-center rounded-full overflow-hidden border border-[#1D2023] group"
      >
        <span className="px-5 py-2.5 bg-[#1D2023] text-white text-sm font-medium">
          Return to Lab
        </span>
        <span className="px-3.5 py-2.5 bg-[#FCCF00] text-[#1D2023] font-mono text-sm group-hover:bg-[#E5BC00] transition-colors">
          ↗
        </span>
      </Link>
    </div>
  );
}
