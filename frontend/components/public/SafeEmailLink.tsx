interface SafeEmailLinkProps {
  email: string;
  className?: string;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders a mailto anchor wrapped in Cloudflare's email_off directive so
 * Scrape Shield does not inject the render-blocking email-decode.min.js script.
 */
export function SafeEmailLink({ email, className = "" }: SafeEmailLinkProps) {
  const safeEmail = escapeAttr(email);
  const safeClass = escapeAttr(className);
  return (
    <span
      dangerouslySetInnerHTML={{
        __html: `<!--email_off--><a href="mailto:${safeEmail}" class="${safeClass}">${safeEmail}</a><!--/email_off-->`,
      }}
    />
  );
}
