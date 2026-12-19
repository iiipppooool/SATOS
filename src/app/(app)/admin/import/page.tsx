import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdminEmail, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ImportForm } from "./form";
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Notice,
  SectionHeading,
  buttonClass,
} from "@/components/ui";

export const metadata = { title: "Import questions" };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const user = await requireUser();
  if (user.role !== "admin" || !isAdminEmail(user.email)) notFound();

  const batches = await prisma.importBatch.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Import questions"
        description="Add questions to the bank from a JSON file. Every new question counts towards the numbered practice tests, which grow automatically as the bank does."
        action={
          <Link href="/practice" className={buttonClass("ghost", "sm")}>
            Back to bank
          </Link>
        }
      />

      <Notice tone="warning">
        <span className="font-medium">Only import questions you own.</span> This site is public
        and paid, so every question here is served to customers. Official College Board questions,
        including those in its educator question bank and Bluebook, and other companies&apos;
        questions cannot be imported. Run a dry run first: it checks every row and reports
        problems without saving anything.
      </Notice>

      <ImportForm />

      {batches.length > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Previous imports</CardTitle>
            </div>
          </CardHeader>
          <CardBody className="pt-3">
            <ul className="divide-y">
              {batches.map((batch) => (
                <li key={batch.id} className="flex items-center justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-text-base">{batch.name}</p>
                    <p className="text-[11px] text-text-subtle">
                      {batch.source.replace(/_/g, " ")} ·{" "}
                      {batch.createdAt.toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {batch.sourceRef ? ` · ${batch.sourceRef}` : ""}
                    </p>
                  </div>
                  <span className="numeric shrink-0 text-xs text-text-muted">
                    {batch.rowsImported} imported
                    {batch.rowsRejected > 0 ? (
                      <span className="text-wrong"> · {batch.rowsRejected} rejected</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
