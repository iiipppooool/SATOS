import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { VOCABULARY } from "@/lib/content/vocabulary";
import { buildVocabQueue, NEW_WORDS_PER_DAY } from "@/lib/domain/vocab";
import { Card, CardBody, ProgressBar, SectionHeading, Stat } from "@/components/ui";
import { VocabReview } from "./review";

export const metadata = { title: "Vocabulary" };
export const dynamic = "force-dynamic";

export default async function VocabularyPage() {
  const user = await requireUser();
  const cards = await prisma.vocabCard.findMany({
    where: { userId: user.id },
    select: { wordId: true, dueAt: true, createdAt: true, repetitions: true },
  });

  const now = new Date();
  const queue = buildVocabQueue(
    VOCABULARY.map((w) => w.id),
    cards.map((c) => ({ wordId: c.wordId, dueAt: c.dueAt, firstSeenAt: c.createdAt })),
    now,
  );
  const byId = new Map(VOCABULARY.map((w) => [w.id, w]));
  const items = [
    ...queue.due.map((id) => ({ word: byId.get(id)!, isNew: false })),
    ...queue.fresh.map((id) => ({ word: byId.get(id)!, isNew: true })),
  ].filter((i) => i.word);

  // "Learned" = recalled correctly at least twice in a row.
  const learned = cards.filter((c) => c.repetitions >= 2).length;

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Vocabulary"
        description={`Words that come up in Words in Context questions, each shown in a sentence. Words you miss come back sooner; words you know drift further apart. Up to ${NEW_WORDS_PER_DAY} new words a day.`}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardBody>
            <Stat label="Due now" value={queue.due.length} tone={queue.due.length ? "accent" : "neutral"} />
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <Stat label="Learned" value={`${learned} / ${VOCABULARY.length}`} />
            <ProgressBar value={learned} max={VOCABULARY.length} className="mt-3" label="Words learned" />
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <Stat label="Not started" value={queue.unseenCount} />
          </CardBody>
        </Card>
      </div>
      <VocabReview items={items} />
    </div>
  );
}
