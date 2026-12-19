/**
 * When reports take a question out of circulation.
 *
 * Three independent reports quarantine a question. One report is noise (a
 * student who misread the stem); three is a pattern worth a human look. An
 * admin's own report quarantines at once, since an admin is the reviewer.
 */
export const QUARANTINE_THRESHOLD = 3;

export const REPORT_REASONS = {
  wrong_key: "The marked answer is wrong",
  unclear: "The question is unclear or has two right answers",
  typo: "Typo or formatting problem",
  bad_figure: "The table or figure is wrong",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export function shouldQuarantine(openReports: number, reporterIsAdmin: boolean): boolean {
  return reporterIsAdmin || openReports >= QUARANTINE_THRESHOLD;
}
