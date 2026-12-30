import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  try {
    const session = await prisma.session.findUnique({ where: { id } });
    if (!session) return NextResponse.json({ error: "Session not found", localOnly: true }, { status: 404 });
    return NextResponse.json(session);
  } catch (error) {
    console.error("Neon session lookup failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable", localOnly: true }, { status: 503 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const input = z.object({
    ownerId: z.string().min(1),
    payload: z.record(z.string(), z.unknown()),
  }).safeParse(await request.json());
  if (!input.success || !prisma) return NextResponse.json({ error: "Invalid session update" }, { status: 400 });
  try {
    const updated = await prisma.session.updateMany({
      where: { id, ownerId: input.data.ownerId },
      data: { payload: input.data.payload as object, updatedAt: new Date() },
    });
    if (updated.count === 0) {
      return NextResponse.json({ error: "Session not found", localOnly: true }, { status: 404 });
    }
    const session = await prisma.session.findUnique({ where: { id } });
    return NextResponse.json(session);
  } catch (error) {
    console.error("Neon session update failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable", localOnly: true }, { status: 503 });
  }
}
