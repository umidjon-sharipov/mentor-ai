import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  await connection();
  const ownerId = request.nextUrl.searchParams.get("ownerId");
  if (!prisma || !ownerId) return NextResponse.json([]);
  try {
    const sessions = await prisma.session.findMany({
      where: { ownerId },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json(sessions);
  } catch (error) {
    console.error("Neon sessions list failed:", error);
    return NextResponse.json([], { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  const input = z.object({
    ownerId: z.string().min(1),
    title: z.string().min(1),
    subject: z.string().min(1),
    payload: z.record(z.string(), z.unknown()),
  }).safeParse(await request.json());
  if (!input.success || !prisma) return NextResponse.json({ error: "Neon database ulanmagan" }, { status: 400 });

  const { ownerId, title, subject, payload } = input.data;
  try {
    const session = await prisma.session.create({
      data: { ownerId, title, subject, payload: payload as Prisma.InputJsonObject },
    });
    const count = await prisma.session.count({ where: { ownerId } });
    if (count > 100) {
      const old = await prisma.session.findMany({ where: { ownerId }, orderBy: { createdAt: "asc" }, take: count - 100 });
      await prisma.session.deleteMany({ where: { id: { in: old.map((item) => item.id) } } });
    }
    return NextResponse.json(session);
  } catch (error) {
    console.error("Neon session create failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable", localOnly: true }, { status: 503 });
  }
}
