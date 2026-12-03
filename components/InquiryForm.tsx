"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { portfolio } from "@/lib/content";

export const INQUIRY_SERVICE_EVENT = "vince:inquiry-service";

export function ServiceInquiryLink({ service, children }: { service: string; children: ReactNode }) {
  return <a href="#contact" onClick={() => window.dispatchEvent(new CustomEvent(INQUIRY_SERVICE_EVENT, { detail: service }))}>{children}<span aria-hidden="true"> ↗</span></a>;
}

export function CopyEmail() {
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  return <div className="copy-email-control">
    <button type="button" className="button-secondary" onClick={async () => {
      try {
        await navigator.clipboard.writeText(portfolio.site.email);
        setCopied(true);
        setStatus(`Copied ${portfolio.site.email}`);
      } catch {
        setCopied(false);
        setStatus(`Select and copy the address above, or email ${portfolio.site.email}.`);
      }
    }}>{copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}Copy email address</button>
    <p className="form-status" role="status" data-copied={copied}>{status}</p>
  </div>;
}
