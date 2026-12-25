import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { ContactForm } from "@/components/public/ContactForm";
import { SafeEmailLink } from "@/components/public/SafeEmailLink";

export async function generateMetadata() {
  return buildPageMetadata("contact", {
    title: "Contact",
    description: "Get in touch with PayTrizz Research for AI research collaborations or applied engineering work.",
    path: "/contact",
  });
}

export default async function ContactPage() {
  const pageRec = await requireActivePage("contact");
  const settings = await getPublicSettingsMap();
  const contactEmail = settings.contact_email || "hello@paytrizz.com";
  const contactPhone = settings.contact_phone || "";
  const contactAddress = settings.contact_address || "";
  const turnstileEnabled = String(settings.feature_turnstile) === "true";

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <span className="eyebrow-label">Get in Touch</span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#1D2023] tracking-tight leading-[1.08]">
            {pageRec?.title || "Let's build something enduring."}
          </h1>
          <p className="text-[#5A6068] leading-relaxed">
            Inquiries go straight to our dedicated lab desk so every request is tracked and answered promptly. Expect a direct reply from our team.
          </p>
          <div className="rounded-2xl border border-[#E5E2D9] bg-[#FAFAF7] p-6 space-y-3 text-sm">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">Direct Desk</div>
              <SafeEmailLink
                email={contactEmail}
                className="font-medium text-[#1D2023] underline decoration-[#FCCF00] decoration-2"
              />
            </div>
            {contactPhone && (
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">Phone</div>
                <div className="text-[#2A2E33]">{contactPhone}</div>
              </div>
            )}
            {contactAddress && (
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">Location</div>
                <div className="text-[#2A2E33]">{contactAddress}</div>
              </div>
            )}
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">Response Window</div>
              <div className="text-[#2A2E33]">Usually within 1-2 business days</div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-7">
          <ContactForm turnstileEnabled={turnstileEnabled} />
        </div>
      </div>
    </div>
  );
}
