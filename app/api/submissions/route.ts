import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const submissionSchema = z.object({
  sessionId: z.string().min(1),
  branchId: z.string().optional(),
  ownerId: z.string().min(1),
  promptId: z.string().min(1),
  prompt: z.string().min(1).max(5000),
  kind: z.enum(["quiz", "text", "latex", "checkbox", "number", "matching"]),
  answer: z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.record(z.string(), z.unknown())]),
});

export async function POST(request: NextRequest) {
  const parsed = submissionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid submission" }, { status: 400 });

  const { data } = parsed;
  let isCorrect: boolean | undefined;
  let score = 0;
  let aiFeedback = "";

  if (typeof data.answer === "number") score = data.answer >= 0 ? 100 : 0;
  if (typeof data.answer === "boolean") {
    isCorrect = data.answer;
    score = data.answer ? 100 : 0;
  }
  if (typeof data.answer === "string" && data.answer.trim()) {
    score = Math.min(100, Math.max(10, data.answer.trim().length * 4));
  }
  if (Array.isArray(data.answer) && data.answer.length) score = 100;
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `Evaluate this learner response fairly.
Prompt: ${data.prompt}
Kind: ${data.kind}
Answer: ${JSON.stringify(data.answer)}
Return plain text feedback with a score, what is correct, what needs improvement, and one next practice step. Use Markdown and LaTeX when needed.` }] }],
            generationConfig: { temperature: 0.25 },
          }),
        },
      );
      if (response.ok) {
        const result = await response.json();
        aiFeedback = result.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || aiFeedback;
      }
    } catch (error) {
      console.error("Submission AI feedback failed:", error);
    }
  }

  if (prisma) {
    try {
      await prisma.submission.create({
        data: {
          sessionId: data.sessionId,
          branchId: data.branchId,
          ownerId: data.ownerId,
          promptId: data.promptId,
          prompt: data.prompt,
          kind: data.kind,
          answer: data.answer as object,
          isCorrect,
          score,
          aiFeedback,
        },
      });
    } catch (error) {
      console.error("Submission persistence failed:", error);
      return NextResponse.json({ error: "Database temporarily unavailable", persisted: false }, { status: 503 });
    }
  }
  return NextResponse.json({ persisted: true, isCorrect, score, aiFeedback });
}
