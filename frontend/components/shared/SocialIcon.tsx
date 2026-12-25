import React from "react";
import { Globe } from "lucide-react";

export interface SocialPlatformOption {
  value: string;
  label: string;
  placeholder: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformOption[] = [
  { value: "github", label: "GitHub", placeholder: "https://github.com/username" },
  { value: "huggingface", label: "Hugging Face", placeholder: "https://huggingface.co/username" },
  { value: "scholar", label: "Google Scholar", placeholder: "https://scholar.google.com/citations?user=..." },
  { value: "orcid", label: "ORCID", placeholder: "https://orcid.org/0000-0000-0000-0000" },
  { value: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { value: "x", label: "X (Twitter)", placeholder: "https://x.com/username" },
  { value: "threads", label: "Threads", placeholder: "https://www.threads.net/@username" },
  { value: "facebook", label: "Facebook", placeholder: "https://facebook.com/username" },
  { value: "youtube", label: "YouTube", placeholder: "https://youtube.com/@handle" },
  { value: "instagram", label: "Instagram", placeholder: "https://instagram.com/username" },
  { value: "website", label: "Website", placeholder: "https://example.com" },
];

export function SocialIcon({
  platform,
  className = "h-4 w-4",
}: {
  platform?: string | null;
  className?: string;
}) {
  const key = (platform || "").toLowerCase().trim();

  switch (key) {
    case "github":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.97 10.97 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.07.79 2.15v3.18c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
      );
    case "huggingface":
    case "hf":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="11" r="8" />
          <circle cx="9.2" cy="9.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="9.5" r="1" fill="currentColor" stroke="none" />
          <path d="M8.8 13.5c.9 1.3 2 2 3.2 2s2.3-.7 3.2-2" />
          <path d="M6.5 17.5c-.8 1.1-1.8 2-2.5 2.5M17.5 17.5c.8 1.1 1.8 2 2.5 2.5" />
        </svg>
      );
    case "scholar":
    case "google_scholar":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 3 1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3Zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9ZM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72Z" />
        </svg>
      );
    case "orcid":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2ZM8.3 17H6.8V8.8h1.5Zm-.75-9.2a.92.92 0 1 1 .92-.92.92.92 0 0 1-.92.92ZM13.5 17h-3.3V8.8h3.4c3 0 4.6 1.78 4.6 4.1 0 2.55-1.76 4.1-4.7 4.1Zm-.1-6.85h-1.7v5.5h1.68c2.1 0 3.24-1.02 3.24-2.75 0-1.6-1.04-2.75-3.22-2.75Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14Zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75ZM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68Zm1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
    case "x":
    case "twitter":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case "facebook":
    case "fb":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13.5 21.95v-8.65h2.9l.44-3.37H13.5V7.78c0-.97.27-1.64 1.67-1.64h1.78V3.13c-.31-.04-1.37-.13-2.6-.13-2.57 0-4.33 1.57-4.33 4.45v2.48H7.1v3.37h2.92v8.65h3.48Z" />
        </svg>
      );
    case "threads":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.59 12c.025 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.96-.065-1.182.408-2.256 1.332-3.023.88-.73 2.123-1.149 3.503-1.18 1.016-.023 1.97.07 2.853.268-.13-.832-.39-1.484-.774-1.946-.537-.644-1.36-.972-2.444-.978l-.034-.001c-.873 0-2.063.24-2.825 1.345l-1.737-1.192c1.052-1.529 2.77-2.273 4.562-2.273h.046c3.218.02 5.14 1.98 5.39 5.507.11.046.22.094.327.145 1.546.727 2.677 1.838 3.271 3.212.785 1.816.846 4.787-1.527 7.11-1.855 1.818-4.104 2.596-7.295 2.617Zm.46-10.742c-.12 0-.24.002-.36.005-1.756.04-2.948.724-2.885 1.842.062 1.132 1.24 1.662 2.52 1.594 1.494-.082 2.597-.972 2.839-3.09-.654-.229-1.364-.351-2.114-.351Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.25 3.6-6.25 3.6Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "website":
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}
