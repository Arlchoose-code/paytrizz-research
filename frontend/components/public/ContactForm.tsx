"use client";

import React, { useCallback, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/card";
import { SplitPillButton } from "@/components/shared/SplitPillButton";
import { TurnstileWidget } from "@/components/shared/TurnstileWidget";

interface ContactFormProps {
  turnstileEnabled?: boolean;
}

export function ContactForm({ turnstileEnabled = false }: ContactFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("engineering");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);

  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 15) {
      toast.error("Please write at least 15 characters in your message.");
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      toast.error("Please complete the verification check first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket_code?: string }>("/api/inquiries", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          phone: phone.trim(),
          topic,
          subject: subject.trim(),
          message: message.trim(),
          website,
          turnstile_token: turnstileEnabled ? turnstileToken : undefined,
          source_url: typeof window !== "undefined" ? window.location.href : "",
        }),
      });
      setTicket(res.data?.ticket_code || "RECEIVED");
      toast.success("Inquiry sent successfully!");
      setName("");
      setEmail("");
      setCompany("");
      setPhone("");
      setSubject("");
      setMessage("");
      if (turnstileEnabled) setResetSignal((s) => s + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send inquiry");
      if (turnstileEnabled) setResetSignal((s) => s + 1);
    } finally {
      setSubmitting(false);
    }
  };

  if (ticket) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center space-y-4">
        <CheckCircle2 className="h-10 w-10 text-emerald-700 mx-auto" />
        <h2 className="font-serif text-3xl text-[#1D2023]">Inquiry Received</h2>
        <p className="text-sm text-[#2A2E33]">
          Reference ticket: <span className="font-mono font-semibold">{ticket}</span>. Our team will reply directly from <code>hello@paytrizz.com</code>.
        </p>
        <button
          type="button"
          onClick={() => setTicket(null)}
          className="text-sm font-medium underline decoration-[#FCCF00] decoration-2 cursor-pointer"
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-8 space-y-5">
      {/* Honeypot hidden field */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="inq-name">Full Name *</Label>
          <Input id="inq-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inq-email">Work Email *</Label>
          <Input id="inq-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@company.com" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="inq-company">Organization</Label>
          <Input id="inq-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company or University" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inq-phone">Phone (Optional)</Label>
          <Input id="inq-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+62 ..." />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inq-topic">Topic</Label>
          <select
            id="inq-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm text-[#1D2023]"
          >
            <option value="engineering">Applied Engineering Project</option>
            <option value="research">Research Collaboration</option>
            <option value="model">Model Licensing / Deployment</option>
            <option value="general">General Inquiry</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="inq-subject">Subject *</Label>
        <Input id="inq-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="How can we help?" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="inq-message">Message *</Label>
        <Textarea
          id="inq-message"
          required
          minLength={15}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your project, timeline, or research question..."
        />
      </div>

      <TurnstileWidget enabled={turnstileEnabled} onToken={handleToken} resetSignal={resetSignal} />

      <div className="pt-2">
        <SplitPillButton type="submit">
          {submitting ? "Sending..." : "Send Inquiry"}
        </SplitPillButton>
      </div>
    </form>
  );
}
