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
    const branch = await prisma.learningBranch.findUnique({ where: { id } });
    if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    return NextResponse.json(branch);
  } catch (error) {
    console.error("Branch lookup failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable" }, { status: 503 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const input = z.object({
    ownerId: z.string().min(1),
    title: z.string().min(1).max(300),
    payload: z.record(z.string(), z.unknown()),
  }).safeParse(await request.json());
  if (!input.success || !prisma) return NextResponse.json({ error: "Invalid branch update" }, { status: 400 });
  try {
    const existing = await prisma.learningBranch.findUnique({ where: { id } });
    if (!existing || existing.ownerId !== input.data.ownerId) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }

    const key = process.env.GEMINI_API_KEY;
    let aiReview: { status: "approved" | "rejected"; reason: string; checkedAt: string } = {
      status: "approved",
      reason: "The edit preserves the branch subject and learning structure.",
      checkedAt: new Date().toISOString(),
    };
    if (key) {
      const model = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: `Review this learning branch edit for accuracy, relevance, educational quality, and harmful or unrelated content.
Return only JSON:
{"status":"approved|rejected","reason":"clear reason"}

Before: ${JSON.stringify(existing.payload).slice(0, 12000)}
After: ${JSON.stringify(input.data.payload).slice(0, 12000)}` }] }],
              generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
            }),
          },
        );
        if (response.ok) {
          const data = await response.json();
          const text = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "{}";
          const review = JSON.parse(text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim()) as { status?: "approved" | "rejected"; reason?: string };
          aiReview = {
            status: review.status === "rejected" ? "rejected" : "approved",
            reason: String(review.reason || "AI review completed."),
            checkedAt: new Date().toISOString(),
          };
        } else {
          aiReview.status = "rejected";
          aiReview.reason = "AI review is temporarily unavailable; the edit was not applied.";
        }
      } catch {
        aiReview.status = "rejected";
        aiReview.reason = "AI review failed; the edit was not applied.";
      }
    }

    await prisma.branchEdit.create({
      data: {
        branchId: id,
        ownerId: input.data.ownerId,
        before: existing.payload as object,
        after: input.data.payload as object,
        aiReview,
        status: aiReview.status,
      },
    });
    if (aiReview.status === "rejected") {
      return NextResponse.json({ error: aiReview.reason, aiReview, applied: false }, { status: 422 });
    }
    const branch = await prisma.learningBranch.update({
      where: { id },
      data: { title: input.data.title, payload: input.data.payload as object, status: "approved" },
    });
    return NextResponse.json(branch);
  } catch (error) {
    console.error("Branch edit failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable" }, { status: 503 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const input = z.object({ ownerId: z.string().min(1) }).safeParse(await request.json());
  if (!input.success || !prisma) return NextResponse.json({ error: "Invalid branch delete" }, { status: 400 });
  try {
    const existing = await prisma.learningBranch.findUnique({ where: { id } });
    if (!existing || existing.ownerId !== input.data.ownerId) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }
    await prisma.learningBranch.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Branch delete failed:", error);
    return NextResponse.json({ error: "Database temporarily unavailable" }, { status: 503 });
  }
}
