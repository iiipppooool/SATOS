"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { reportQuestionAction } from "@/app/report/actions";
import { REPORT_REASONS, type ReportReason } from "@/lib/domain/reports";
import { Button, Select, Textarea } from "./ui";

export function ReportQuestion({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("wrong_key");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | string>("idle");
  const [pending, startTransition] = useTransition();

  if (status === "sent") {
    return <p className="text-[11px] text-text-subtle">Thanks. We&apos;ll review this question.</p>;
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-[11px] text-text-subtle hover:text-text-base"
      >
        <Flag className="h-3 w-3" /> Report a problem with this question
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-[var(--radius-control)] border p-3">
      <Select
        aria-label="What is wrong?"
        value={reason}
        onChange={(e) => setReason(e.target.value as ReportReason)}
      >
        {Object.entries(REPORT_REASONS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      <Textarea
        aria-label="Details (optional)"
        rows={2}
        maxLength={1000}
        placeholder="Optional: what should the answer be, or what is unclear?"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await reportQuestionAction({ questionId, reason, note });
              setStatus(res.ok ? "sent" : (res.error ?? "Could not send."));
            })
          }
        >
          Send report
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      {status !== "idle" ? <p className="text-[11px] text-wrong">{status}</p> : null}
    </div>
  );
}
