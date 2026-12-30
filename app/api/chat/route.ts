import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import pdf from "pdf-parse";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  sessionId: z.string().min(1),
  ownerId: z.string().min(1),
  parentId: z.string().nullable().optional(),
  message: z.string().min(1).max(3000),
  context: z.string().max(12000).optional(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).max(30).optional(),
  webSearch: z.boolean().optional(),
  mode: z.enum(["chat", "agent"]).optional().default("chat"),
  branchId: z.string().nullable().optional(),
  branchPath: z.array(z.string()).max(40).optional(),
  chat: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
  fileText: z.string().max(35000).optional(),
  selectedText: z.string().max(500).optional(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  let fileText: string | undefined;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await request.formData();
    raw = JSON.parse(String(form.get("payload") || "{}"));
    const file = form.get("file");
    if (file instanceof File) {
      if (file.size > 12 * 1024 * 1024) return NextResponse.json({ error: "File exceeds 12 MB." }, { status: 413 });
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const parsedPdf = await pdf(Buffer.from(await file.arrayBuffer()));
        fileText = parsedPdf.text.slice(0, 35000);
      } else if (file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name)) {
        fileText = (await file.text()).slice(0, 35000);
      }
    }
  } else {
    raw = await request.json();
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Xato so‘rov" }, { status: 400 });
  const preferred = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  const models = [...new Set([preferred, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3-flash-preview"])];
  const keys = [...new Set([
    ...(process.env.GEMINI_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    process.env.GEMINI_API_KEY || "",
  ].filter(Boolean))];
  if (!keys.length) return NextResponse.json({ error: "Gemini API key is missing. Set GEMINI_API_KEY or GEMINI_API_KEYS on the server." }, { status: 503 });
  const contents = (parsed.data.history || []).slice(-20).map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }));
  contents.push({
    role: "user",
    parts: [{ text: `Learning context:\n${parsed.data.context || ""}\n\nAttached document text:\n${fileText || parsed.data.fileText || "None"}\n\nSelected text:\n${parsed.data.selectedText || "None"}\n\nStudent question:\n${parsed.data.message}\n\nKeep selected text and student question separate. Answer the student question using the selected text only as context.
Use rich Markdown and GFM. Render math with KaTeX LaTeX using $...$ and $$...$$. Use ordered/unordered lists, tables, checkboxes, and code blocks naturally.

${parsed.data.mode === "agent" ? `Return only valid JSON in this shape:
{
 "answer":"direct answer in the student's language",
 "overview":{"title":"specific branch title","summary":"4-8 sentence overview","steps":[{"title":"step","content":"clear explanation"}],"diagram":"Mermaid flowchart TD or sequenceDiagram syntax","diagrams":[{"title":"diagram title","diagram":"Mermaid syntax","explanation":"what it shows"}],"terms":[{"term":"term","definition":"definition","example":"example"}],"quiz":[{"question":"question","options":["A","B","C","D"],"answer":0,"explanation":"why"}],"flashcards":[{"front":"prompt","back":"answer"}],"relatedQuestions":["up to 40 focused follow-up questions"]}
}
Answer the exact question. Build a useful nested learning branch, not a generic response.
Provide substantial Pro-grade detail: at least 8 learning steps, at least 12 terms, at least 3 diagrams, at least 12 quiz questions, at least 20 flashcards, and up to 40 focused follow-up questions when the topic supports them.
Do not repeat generic definitions; use topic-specific examples, prerequisites, cause-and-effect, and practical exercises.` : `Return only valid JSON in this shape:
{
 "answer":"direct answer in the student's language",
 "followUps":["up to 3 focused follow-up questions"]
}
Use the exact question and provide a short clear answer. Do not create a branch or overview.`}` }],
  });

  let data: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> } | null = null;
  let lastStatus = 503;
  for (const model of models) {
    for (const apiKey of keys) {
      const attempts = parsed.data.webSearch ? [true, false] : [false];
      for (const withSearch of attempts) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 20_000);
          try {
            const response = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents,
                  generationConfig: { temperature: parsed.data.mode === "agent" ? 0.35 : 0.45, responseMimeType: "application/json" },
                  ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
                }),
                signal: controller.signal,
              },
            );
            clearTimeout(timeout);
            lastStatus = response.status;
            if (response.ok) {
              data = await response.json();
              break;
            }
            if ([429, 503].includes(response.status)) {
              await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
              continue;
            }
            break;
          } catch {
            clearTimeout(timeout);
            lastStatus = 503;
            await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
          }
        }
        if (data) break;
      }
      if (data) break;
    }
    if (data) break;
  }
  if (!data) {
    return NextResponse.json({
      error: lastStatus === 429
        ? "Gemini quota is exhausted. Add billing or use a key with available quota."
        : "Gemini is temporarily unavailable. Please retry in a moment.",
    }, { status: lastStatus === 429 ? 429 : 503 });
  }
  const text = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
  let reply = "The response could not be parsed.";
  let overview: {
    title: string;
    summary: string;
    steps: Array<{ title: string; content: string }>;
    diagram: string;
    relatedQuestions: string[];
    diagrams?: Array<{ title: string; diagram: string; explanation: string }>;
    terms?: Array<{ term: string; definition: string; example: string }>;
    quiz?: Array<{ question: string; options: string[]; answer: number; explanation: string }>;
    flashcards?: Array<{ front: string; back: string }>;
  } | undefined;
  let followUps: string[] = [];
  try {
    const clean = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const result = JSON.parse(clean) as {
      answer?: string;
      overview?: typeof overview;
    };
    reply = result.answer || text;
    if (Array.isArray((result as { followUps?: unknown }).followUps)) {
      followUps = ((result as { followUps: unknown[] }).followUps).slice(0, 3).map(String).filter(Boolean);
    }
    if (result.overview) {
      overview = {
        title: String(result.overview.title || "Learning branch"),
        summary: String(result.overview.summary || reply),
        steps: Array.isArray(result.overview.steps) ? result.overview.steps.slice(0, 40).map((step) => ({
          title: String(step.title),
          content: String(step.content),
        })) : [],
        diagram: String(result.overview.diagram || "flowchart TD\n A[Question] --> B[Answer]\n B --> C[Practice]"),
        diagrams: Array.isArray((result.overview as { diagrams?: unknown[] }).diagrams)
          ? (result.overview as { diagrams: Array<{ title?: unknown; diagram?: unknown; explanation?: unknown }> }).diagrams
              .slice(0, 12)
              .map((item) => ({
                title: String(item.title || "Visual map"),
                diagram: String(item.diagram || "flowchart TD\n A[Start] --> B[Finish]"),
                explanation: String(item.explanation || ""),
              }))
          : [],
        terms: Array.isArray((result.overview as { terms?: unknown[] }).terms)
          ? (result.overview as { terms: Array<{ term?: unknown; definition?: unknown; example?: unknown }> }).terms
              .slice(0, 40)
              .map((item) => ({
                term: String(item.term || ""),
                definition: String(item.definition || ""),
                example: String(item.example || ""),
              }))
              .filter((item) => item.term)
          : [],
        quiz: Array.isArray((result.overview as { quiz?: unknown[] }).quiz)
          ? (result.overview as { quiz: Array<{ question?: unknown; options?: unknown[]; answer?: unknown; explanation?: unknown }> }).quiz
              .slice(0, 40)
              .map((item) => ({
                question: String(item.question || ""),
                options: Array.isArray(item.options) ? item.options.slice(0, 6).map(String) : [],
                answer: typeof item.answer === "number" ? item.answer : 0,
                explanation: String(item.explanation || ""),
              }))
              .filter((item) => item.question)
          : [],
        flashcards: Array.isArray((result.overview as { flashcards?: unknown[] }).flashcards)
          ? (result.overview as { flashcards: Array<{ front?: unknown; back?: unknown }> }).flashcards
              .slice(0, 40)
              .map((item) => ({ front: String(item.front || ""), back: String(item.back || "") }))
              .filter((item) => item.front)
          : [],
        relatedQuestions: Array.isArray(result.overview.relatedQuestions)
          ? result.overview.relatedQuestions
              .slice(0, 40)
              .map((item) => {
                if (typeof item === "string") return item;
                if (item && typeof item === "object") {
                  const value = item as Record<string, unknown>;
                  return String(value.question || value.title || value.text || "");
                }
                return "";
              })
              .filter(Boolean)
          : [],
      };
    }
  } catch {
    reply = text || "The response could not be parsed.";
  }

  if (prisma) {
    try {
      await prisma.message.createMany({
        data: [
          { sessionId: parsed.data.sessionId, role: "user", content: parsed.data.message, parentId: parsed.data.parentId, branchId: parsed.data.branchId, mode: parsed.data.mode },
          { sessionId: parsed.data.sessionId, role: "assistant", content: reply, parentId: parsed.data.parentId, branchId: parsed.data.branchId, mode: parsed.data.mode, overview: overview as object, followUps: { items: followUps } as object },
        ],
      });
      if (parsed.data.chat) {
        const existing = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
        if (existing) {
          const existingPayload = (existing.payload || {}) as Record<string, unknown>;
          const savedChat = [...parsed.data.chat.slice(-49), {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: reply,
            parentId: parsed.data.chat.at(-1) && typeof parsed.data.chat.at(-1)?.id === "string"
              ? parsed.data.chat.at(-1)?.id
              : null,
            children: [],
            overview: overview || null,
            followUps,
          }];
          await prisma.session.update({
            where: { id: parsed.data.sessionId },
            data: {
              payload: {
                ...existingPayload,
                chat: savedChat,
                branchPath: parsed.data.branchPath || [],
                updatedByBranchId: parsed.data.branchId || null,
              } as object,
            },
          });
        }
      }
    } catch (error) {
      console.error("Neon Message table unavailable:", error);
    }
  }
  return NextResponse.json({ reply, overview, followUps });
}
