import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const branchSchema = z.object({
  id: z.string().optional(),
  sessionId: z.string().min(1),
  ownerId: z.string().min(1),
  parentId: z.string().nullable().optional(),
  title: z.string().min(1).max(300),
  payload: z.record(z.string(), z.unknown()),
});

export async function POST(request: NextRequest) {
  const input = branchSchema.safeParse(await request.json());
  if (!input.success) return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  if (!prisma) return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  try {
    const branch = await prisma.learningBranch.create({
      data: {
        id: input.data.id,
        sessionId: input.data.sessionId,
        ownerId: input.data.ownerId,
        parentId: input.data.parentId,
        title: input.data.title,
        payload: input.data.payload as Prisma.InputJsonObject,
      },
    });
    return NextResponse.json(branch);
  } catch (error) {
    console.error("Branch create failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable" }, { status: 503 });
  }
}

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const ownerId = request.nextUrl.searchParams.get("ownerId");
  if (!sessionId || !ownerId || !prisma) return NextResponse.json([]);
  try {
    const branches = await prisma.learningBranch.findMany({
      where: { sessionId, ownerId },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json(branches);
  } catch (error) {
    console.error("Branch list failed:", error);
    return NextResponse.json([]);
  }
}
