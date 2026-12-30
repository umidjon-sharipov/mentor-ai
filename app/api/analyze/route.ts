import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import pdf from "pdf-parse";
import { MentorData } from "@/lib/analysis";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  subject: z.string().min(1).max(80),
  topic: z.string().min(2).max(1000),
  ownerId: z.string().min(1).max(100),
  title: z.string().nullish().transform((value) => value || undefined),
  webSearch: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
});

async function callGemini(prompt: string, webSearch: boolean) {
  const keys = [...new Set([
    ...(process.env.GEMINI_API_KEYS || "").split(",").map((key) => key.trim()).filter(Boolean),
    process.env.GEMINI_API_KEY || "",
  ].filter(Boolean))];
  if (!keys.length) return null;
  const preferred = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  const models = [...new Set([preferred, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3-flash-preview"])];

  for (const model of models) {
    for (const key of keys) {
      const attempts = webSearch ? [true, false] : [false];
      for (const withSearch of attempts) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 20_000);
          try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
            const response = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.35, responseMimeType: "application/json" },
                ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
              }),
              signal: controller.signal,
            });
            clearTimeout(timeout);
            if (response.ok) {
              const data = await response.json();
              const text = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
              if (text) return text;
            }
            if (response.status === 503 || response.status === 429) {
              await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
              continue;
            }
            throw new Error(`Gemini: ${response.status}`);
          } catch (error) {
            clearTimeout(timeout);
            if (error instanceof Error && error.message.startsWith("Gemini:")) throw error;
            await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
          }
        }
      }
    }
  }
  throw new Error("Gemini: all available lite models are temporarily unavailable");
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const parsed = bodySchema.parse({
      subject: form.get("subject"),
      topic: form.get("topic"),
      ownerId: form.get("ownerId"),
      title: form.get("title"),
      webSearch: form.get("webSearch"),
    });
    const file = form.get("file");
    let documentText = "";
    let fileName = "";
    if (file instanceof File) {
      fileName = file.name;
      if (file.size > 12 * 1024 * 1024) throw new Error("Fayl 12 MB dan katta.");
      if (file.type === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
        const parsedPdf = await pdf(Buffer.from(await file.arrayBuffer()));
        documentText = parsedPdf.text.slice(0, 35000);
      } else if (file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(fileName)) {
        documentText = (await file.text()).slice(0, 35000);
      }
    }

    const prompt = `You are an expert adaptive tutor. Produce a complete, factually accurate learning experience.
Subject: ${parsed.subject}
Requested topic: ${parsed.topic}
Document name: ${fileName || "None"}
Document text: ${documentText || "None"}

Do not repeat the same generic fallback. Analyze the actual topic and requested level. Create a complete overview, modular breakdown, prerequisites, cause-and-effect, examples, diagrams, and questions.
If the topic is an academic field or career path, map the major modules and explain what each module contains.
Create Pro-depth content: at least 8 learning steps, at least 12 key terms, at least 3 diagrams, at least 12 quiz questions, at least 20 flashcards, and up to 40 follow-up learning paths.
Respond in the same language as the requested topic unless the topic is neutral: for this app, use English by default.
Use current knowledge and web grounding when useful.
Use rich Markdown in explanations: headings, tables, ordered lists, unordered lists, checkboxes, and fenced code where useful.
Use KaTeX/LaTeX for math and chemical formulas; use $...$ for inline formulas and $$...$$ for display formulas.
Include fill-in, calculation, checkbox, and short-response practice opportunities in steps and quiz data whenever applicable.
Return only valid JSON matching this structure:
{
 "title":"specific title",
 "subject":"subject",
 "summary":"clear 3-5 sentence overview",
 "steps":[{"title":"specific section","content":"accurate explanation","example":"concrete real-world example"}],
 "terms":[{"term":"term","definition":"definition","example":"example"}],
 "diagram":"Mermaid flowchart TD code with real sections",
 "diagrams":[{"title":"diagram title","diagram":"Mermaid syntax","explanation":"what it shows"}],
 "quiz":[{"question":"question","options":["A","B","C","D"],"answer":0,"explanation":"why"}],
 "flashcards":[{"front":"prompt","back":"answer"}]
}`;
    let analysis: MentorData;
    try {
      const text = await callGemini(prompt, parsed.webSearch === true);
      if (!text) throw new Error("API key missing");
      const clean = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const parsedAnalysis = JSON.parse(clean) as Partial<MentorData>;
      if (!parsedAnalysis.title || !Array.isArray(parsedAnalysis.steps) || parsedAnalysis.steps.length === 0) {
        throw new Error("Incomplete AI response");
      }
      if (parsedAnalysis.steps) parsedAnalysis.steps = parsedAnalysis.steps.slice(0, 40);
      if (parsedAnalysis.terms) parsedAnalysis.terms = parsedAnalysis.terms.slice(0, 40);
      if (parsedAnalysis.quiz) parsedAnalysis.quiz = parsedAnalysis.quiz.slice(0, 40);
      if (parsedAnalysis.flashcards) parsedAnalysis.flashcards = parsedAnalysis.flashcards.slice(0, 40);
      const extraDiagrams = (parsedAnalysis as MentorData & { diagrams?: Array<{ title: string; diagram: string; explanation: string }> }).diagrams;
      if (extraDiagrams) (parsedAnalysis as MentorData & { diagrams: typeof extraDiagrams }).diagrams = extraDiagrams.slice(0, 12);
      analysis = parsedAnalysis as MentorData;
    } catch (error) {
      console.error("Gemini analysis failed:", error instanceof Error ? error.message : error);
      const message = error instanceof Error ? error.message : "AI analysis failed";
      return NextResponse.json({
        error: message.includes("429") || message.includes("quota")
          ? "Gemini quota is exhausted. Add billing or use a key with available quota."
          : message.includes("404")
            ? "The configured Gemini model is unavailable. Set GEMINI_MODEL to an available generateContent model."
            : "Gemini analysis failed. Check the server API key and model.",
      }, { status: 502 });
    }

    let sessionId = "";
    let persisted = false;
    if (prisma) {
      try {
        const session = await prisma.session.create({
          data: { title: analysis.title, subject: parsed.subject, ownerId: parsed.ownerId, payload: analysis as object },
        });
        sessionId = session.id;
        persisted = true;
      } catch (error) {
        console.error("Neon Session table unavailable:", error);
        sessionId = `local-${Date.now()}`;
      }
    } else {
      sessionId = `local-${Date.now()}`;
    }

    return NextResponse.json({ sessionId, analysis, persisted });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kutilmagan xato";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
