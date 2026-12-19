import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normaliseRoomCode } from "@/lib/domain/blitz";
import { BlitzRoom } from "./room";

export const metadata = { title: "Blitz" };
export const dynamic = "force-dynamic";

export default async function BlitzRoomPage({ params }: { params: Promise<{ code: string }> }) {
  await requireUser();
  const code = normaliseRoomCode((await params).code);
  const room = await prisma.blitzRoom.findUnique({ where: { code }, select: { id: true } });
  if (!room) notFound();
  return <BlitzRoom code={code} />;
}
