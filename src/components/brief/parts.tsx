import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DecisionStatus } from "@/lib/verify";

const TONE: Record<DecisionStatus, string> = {
  confirmed: "border-confirmed/40 bg-confirmed-soft text-confirmed",
  unclear: "border-unclear/40 bg-unclear-soft text-unclear",
  missing: "border-missing/40 bg-missing-soft text-missing",
};
const WORD: Record<DecisionStatus, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

export function StatusTag({ status }: { status: DecisionStatus }) {
  return (
    <span className={cn("rounded-sm border px-1.5 py-0.5 text-xs font-semibold", TONE[status])}>
      {WORD[status]}
    </span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-sm border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
      {children}
    </span>
  );
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function CopyButton({ label, getText }: { label: string; getText: () => string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={copy}>
      {copied ? "Copied" : label}
    </Button>
  );
}

export function DownloadButton({
  label,
  filename,
  getText,
}: {
  label: string;
  filename: string;
  getText: () => string;
}) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([getText()], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={download}>
      {label}
    </Button>
  );
}

/** An in-page yes/no prompt; the app never uses browser dialogs. */
export function Confirm({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div role="alertdialog" aria-label={message} className="rounded-md border border-unclear/40 bg-unclear-soft p-3 text-sm">
      <p className="text-foreground">{message}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
