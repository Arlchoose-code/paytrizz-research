"use client";

import { ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface MailPolicyDialogProps {
  open: boolean;
  loading?: boolean;
  onAccept: () => void;
}

export function MailPolicyDialog({ open, loading = false, onAccept }: MailPolicyDialogProps) {
  return (
    <Dialog open={open}>
      <DialogContent className="max-w-lg" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF5C2] text-[#1D2023] mb-2">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <DialogTitle>Company Mail & Audit Policy</DialogTitle>
          <DialogDescription>
            Before creating or accessing @paytrizz.com mailboxes, please acknowledge our transparency policy.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm text-[#2A2E33] rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
          <p>
            <strong>1. Work Mail Transparency:</strong> Company and member <code>@paytrizz.com</code> mailboxes belong to PayTrizz Research and are subject to read-only compliance monitoring by administrators.
          </p>
          <p>
            <strong>2. Complete Access Auditing:</strong> Every admin inspection of a mailbox, message, or attachment is permanently recorded in <code>mail_logs</code> (actor, timestamp, IP address, and target).
          </p>
          <p>
            <strong>3. Retention Policy:</strong> Deleted mailboxes enter a 30-day quarantine before permanent removal to protect project continuity.
          </p>
        </div>
        <div className="flex justify-end pt-2">
          <Button variant="accent" onClick={onAccept} disabled={loading}>
            {loading ? "Saving…" : "I Understand & Accept"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
