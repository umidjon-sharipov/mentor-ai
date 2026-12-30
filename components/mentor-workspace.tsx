"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import mermaid from "mermaid";
import {
  ArrowUp, BookOpen, Download, FileText, Globe2, Mic, Paperclip, Moon, Palette,
  Plus, Sun, Upload, WandSparkles, X,
} from "lucide-react";
import { useWorkspaceStore, type ChatNode } from "@/lib/store";
import type { MentorData } from "@/lib/analysis";
import RichContent from "./rich-content";

type Props = { sessionId?: string; initialBranchId?: string };

function branchToAnalysis(
  base: MentorData,
  selected: ChatNode,
): MentorData {
  const overview = selected.overview;
  if (!overview) return base;
  return {
    title: overview.title,
    subject: base.subject,
    summary: overview.summary,
    steps: overview.steps.map((step) => ({
      title: step.title,
      content: step.content,
      example: "",
    })),
    terms: overview.terms || base.terms,
    diagram: overview.diagram,
    quiz: overview.quiz || base.quiz,
    flashcards: overview.flashcards || base.flashcards,
    diagrams: overview.diagrams || (overview.diagram ? [{ title: overview.title, diagram: overview.diagram, explanation: overview.summary }] : []),
  };
}

export default function MentorWorkspace({ sessionId, initialBranchId }: Props) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const { analysis, setAnalysis, chat, setChat, addChat, resetChat, resetWorkspace } = useWorkspaceStore();
  const [subject, setSubject] = useState("General");
  const [topic, setTopic] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("steps");
  const [message, setMessage] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [diagramSvg, setDiagramSvg] = useState("");
  const [diagramCollectionSvg, setDiagramCollectionSvg] = useState<Array<{ title: string; svg: string; explanation: string }>>([]);
  const [branchDiagramSvg, setBranchDiagramSvg] = useState("");
  const [webSearch, setWebSearch] = useState(false);
  const [greeting, setGreeting] = useState("Good evening");
  const [ownerId, setOwnerId] = useState("");
  const [currentSessionId, setCurrentSessionId] = useState(sessionId || "");
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [aiMode, setAiMode] = useState<"chat" | "agent">("chat");
  const [selectedText, setSelectedText] = useState("");
  const [chatFile, setChatFile] = useState<File | null>(null);
  const chatFileRef = useRef<HTMLInputElement>(null);
  const [design, setDesign] = useState<"standard" | "apple">("standard");
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const glassCanvasRef = useRef<HTMLCanvasElement>(null);
  const [chatDock, setChatDock] = useState<"panel" | "floating" | "fullscreen">("panel");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResults, setQuizResults] = useState<Record<string, { correct: boolean; feedback: string }>>({});
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchEditText, setBranchEditText] = useState("");

  useEffect(() => {
    if (design !== "apple") return;
    const canvas = glassCanvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;
    let active = true;
    const draw = () => {
      if (!active) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(rect.width * ratio) || canvas.height !== Math.floor(rect.height * ratio)) {
        canvas.width = Math.floor(rect.width * ratio);
        canvas.height = Math.floor(rect.height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);
      const time = performance.now() * 0.00018;
      const orbA = context.createRadialGradient(rect.width * (0.24 + Math.sin(time) * 0.08), rect.height * 0.24, 0, rect.width * 0.24, rect.height * 0.24, rect.width * 0.38);
      orbA.addColorStop(0, "rgba(96,165,250,.22)");
      orbA.addColorStop(1, "rgba(96,165,250,0)");
      context.fillStyle = orbA;
      context.fillRect(0, 0, rect.width, rect.height);
      const orbB = context.createRadialGradient(rect.width * (0.78 + Math.cos(time * 1.2) * 0.06), rect.height * 0.72, 0, rect.width * 0.78, rect.height * 0.72, rect.width * 0.32);
      orbB.addColorStop(0, "rgba(147,197,253,.16)");
      orbB.addColorStop(1, "rgba(147,197,253,0)");
      context.fillStyle = orbB;
      context.fillRect(0, 0, rect.width, rect.height);
      frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
    };
  }, [design]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let id = localStorage.getItem("mentorai-owner");
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem("mentorai-owner", id);
      }
      setOwnerId(id);
      const savedDesign = localStorage.getItem("mentorai-design");
      if (savedDesign === "apple" || savedDesign === "standard") setDesign(savedDesign);
      if (sessionId) {
        const saved = localStorage.getItem(`mentorai-session-${sessionId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setAnalysis(parsed.analysis);
          setChat(parsed.chat || []);
          if (initialBranchId) {
            const selected = (parsed.chat || []).find((node: ChatNode) => node.id === initialBranchId);
            if (selected?.overview) setAnalysis(branchToAnalysis(parsed.analysis, selected));
            setSelectedBranchId(initialBranchId);
            setActiveTab("steps");
          }
        }
        fetch(`/api/sessions/${sessionId}`)
          .then((response) => response.ok ? response.json() : null)
          .then((session) => {
            if (!session?.payload) return;
            const payload = session.payload as { analysis?: typeof analysis; chat?: ChatNode[] };
            if (payload.analysis) setAnalysis(payload.analysis);
            if (Array.isArray(payload.chat)) {
              const loadedChat = payload.chat.slice(-50);
              setChat(loadedChat);
              if (initialBranchId) {
                const selected = loadedChat.find((node) => node.id === initialBranchId);
                setSelectedBranchId(initialBranchId);
                setActiveTab("steps");
                if (payload.analysis && selected?.overview) {
                  setAnalysis(branchToAnalysis(payload.analysis as MentorData, selected));
                }
              }
            }
          })
          .catch(() => undefined);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sessionId, initialBranchId, setAnalysis, setChat]);

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();
      setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    };
    updateGreeting();
    const timer = window.setInterval(updateGreeting, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!analysis) return;
    localStorage.setItem("mentorai-last", JSON.stringify({ analysis, chat }));
    document.title = `${analysis.title} - MentorAI`;
  }, [analysis, chat]);
  useEffect(() => {
    if (!analysis) document.title = "MentorAI - AI Learning Mentor";
  }, [analysis]);

  useEffect(() => {
    document.documentElement.dataset.design = design;
    localStorage.setItem("mentorai-design", design);
  }, [design]);

  useEffect(() => {
    if (!analysis || !currentSessionId) return;
    localStorage.setItem(`mentorai-session-${currentSessionId}`, JSON.stringify({
      analysis,
      chat,
      updatedAt: new Date().toISOString(),
    }));
    if (!ownerId || !currentSessionId.startsWith("local-")) {
      fetch(`/api/sessions/${currentSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId, payload: { analysis, chat, branchPaths: true } }),
      }).catch(() => undefined);
    }
  }, [analysis, chat, currentSessionId, ownerId]);

  useEffect(() => {
    if (!analysis?.diagram || activeTab !== "diagram") return;
    let cancelled = false;
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === "dark" ? "dark" : "default",
      securityLevel: "strict",
    });
    mermaid.render(`mentor-diagram-${crypto.randomUUID()}`, analysis.diagram)
      .then(({ svg }) => {
        if (!cancelled) setDiagramSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setDiagramSvg("");
      });
    const sources = analysis.diagrams || [];
    Promise.all(sources.map(async (item, index) => {
      try {
        const rendered = await mermaid.render(`mentor-diagram-${index}-${crypto.randomUUID()}`, item.diagram);
        return { title: item.title, svg: rendered.svg, explanation: item.explanation };
      } catch {
        return null;
      }
    })).then((items) => {
      if (!cancelled) setDiagramCollectionSvg(items.filter((item): item is { title: string; svg: string; explanation: string } => Boolean(item)));
    });
    return () => { cancelled = true; };
  }, [analysis, activeTab, theme]);

  useEffect(() => {
    const selected = chat.find((node) => node.id === selectedBranchId);
    if (!selected?.overview?.diagram) {
      return;
    }
    let cancelled = false;
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === "dark" ? "dark" : "default",
      securityLevel: "strict",
    });
    mermaid.render(`branch-diagram-${crypto.randomUUID()}`, selected.overview.diagram)
      .then(({ svg }) => {
        if (!cancelled) setBranchDiagramSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setBranchDiagramSvg("");
      });
    return () => { cancelled = true; };
  }, [chat, selectedBranchId, theme]);

  async function analyze() {
    if (!topic.trim()) {
      setError("Enter a topic or attach a document.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.set("subject", subject);
      form.set("topic", topic);
      form.set("ownerId", ownerId);
      form.set("webSearch", String(webSearch));
      if (file) form.set("file", file);
      const response = await fetch("/api/analyze", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analysis failed.");
      setAnalysis(data.analysis);
      setCurrentSessionId(data.sessionId);
      resetChat();
      localStorage.setItem(`mentorai-session-${data.sessionId}`, JSON.stringify({ analysis: data.analysis, chat: [], createdAt: new Date().toISOString() }));
      if (!sessionId) router.push(`/session/${encodeURIComponent(data.sessionId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setLoading(false);
    }
  }

  function buildBranchPath(nodes: ChatNode[], assistantId: string): string[] {
    const path: string[] = [];
    let cursor = nodes.find((node) => node.id === assistantId);
    while (cursor) {
      path.unshift(cursor.id);
      if (!cursor.parentId) break;
      const parentUser = nodes.find((node) => node.id === cursor?.parentId);
      cursor = parentUser?.parentId
        ? nodes.find((node) => node.id === parentUser.parentId && node.role === "assistant")
        : undefined;
    }
    return path.filter((id, index, all) => all.indexOf(id) === index);
  }

  async function sendChat(branchParent: string | null = parentId) {
    if (!message.trim()) return;
    if (chat.length >= 50) {
      setError("This session has reached the 50-question branch limit.");
      return;
    }
    const question = message.trim();
    const selectionContext = selectedText;
    setMessage("");
    setSelectedText("");
    const userNode: ChatNode = { id: crypto.randomUUID(), role: "user", content: question, parentId: branchParent, children: [] };
    addChat(userNode);
    const history = chat.map((item) => ({ role: item.role, content: item.content }));
    try {
      const payload = {
        sessionId: currentSessionId,
          ownerId,
          parentId: branchParent,
          message: question,
          context: analysis ? JSON.stringify(analysis).slice(0, 12000) : "",
          history,
          webSearch,
          mode: aiMode,
          branchId: branchParent,
          selectedText: selectionContext,
          chat: [...chat, userNode],
      };
      const form = new FormData();
      form.set("payload", JSON.stringify(payload));
      if (chatFile) form.set("file", chatFile);
      setChatFile(null);
      const response = await fetch("/api/chat", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const assistantId = crypto.randomUUID();
      const assistantNode: ChatNode = {
        id: assistantId,
        role: "assistant",
        content: data.reply,
        parentId: userNode.id,
        children: [],
        overview: data.overview,
        followUps: data.followUps,
      };
      const nextChat = [...chat, userNode, assistantNode].slice(-50);
      setChat(nextChat);
      const parentAssistantId = branchParent
        ? chat.find((node) => node.id === branchParent)?.parentId
        : null;
      void parentAssistantId;
      const branchPath = aiMode === "agent" ? buildBranchPath(nextChat, assistantId) : [];
      if (aiMode === "agent" && branchPath.length > 0) {
        router.push(`/session/${encodeURIComponent(currentSessionId)}/${branchPath.map(encodeURIComponent).join("/")}`);
      }
      if (ownerId && !currentSessionId.startsWith("local-")) {
        fetch(`/api/sessions/${currentSessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: assistantId,
            ownerId,
            payload: { analysis, chat: nextChat, branchPaths: branchPath, updatedAt: new Date().toISOString() },
          }),
        }).catch(() => undefined);
      }
      setSelectedBranchId(assistantId);
      setParentId(userNode.id);
      if (ownerId) {
        void fetch("/api/branches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: currentSessionId,
            ownerId,
            parentId: branchParent,
            title: data.overview?.title || "Learning branch",
            payload: data.overview || { answer: data.reply },
          }),
        }).catch(() => undefined);
      }
    } catch (err) {
      addChat({ id: crypto.randomUUID(), role: "assistant", content: err instanceof Error ? err.message : "Javob olishda xato.", parentId: userNode.id, children: [] });
    }
  }

  async function saveBranchEdit(branchId: string, title: string) {
    if (!branchEditText.trim()) return;
    try {
      const response = await fetch(`/api/branches/${encodeURIComponent(branchId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId,
          title,
          payload: { title, summary: branchEditText, editedByUser: true },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Branch edit was rejected.");
      setEditingBranchId(null);
      setBranchEditText("");
      setSelectedBranchId(branchId);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Branch edit failed.");
    }
  }

  async function deleteBranch(branchId: string) {
    try {
      const response = await fetch(`/api/branches/${encodeURIComponent(branchId)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId }),
      });
      if (!response.ok) throw new Error("Branch could not be deleted.");
      setChat(chat.filter((node) => node.id !== branchId));
      setSelectedBranchId(null);
      setEditingBranchId(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Branch delete failed.");
    }
  }

  async function submitPracticeAnswer(stepIndex: number, prompt: string) {
    const answer = practiceAnswers[`practice-${stepIndex}`]?.trim();
    if (!answer) return;
    try {
      await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: currentSessionId,
          branchId: initialBranchId || selectedBranchId,
          ownerId,
          promptId: `practice-${stepIndex}`,
          prompt,
          kind: "text",
          answer,
        }),
      });
      setError("");
      setMessage(`Evaluate my answer to this practice task: "${prompt}"\nMy answer: "${answer}"`);
      setAiMode("chat");
    } catch {
      setError("Practice answer could not be sent.");
    }
  }

  async function submitQuizAnswer(
    quizIndex: number,
    quiz: { question: string; options: string[]; answer: number; explanation: string },
  ) {
    const selected = quizAnswers[`${activeTab}-${quizIndex}`];
    if (selected === undefined) return;
    const correct = selected === quiz.answer;
    setQuizResults((current) => ({
      ...current,
      [`${activeTab}-${quizIndex}`]: {
        correct,
        feedback: correct ? "Correct. " + quiz.explanation : "Not quite. " + quiz.explanation,
      },
    }));
    try {
      await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: currentSessionId,
          branchId: initialBranchId || selectedBranchId,
          ownerId,
          promptId: `${activeTab}-${quizIndex}`,
          prompt: quiz.question,
          kind: "quiz",
          answer: selected,
        }),
      });
    } catch {
      // The local quiz result remains available if persistence is temporarily unavailable.
    }
  }

  function exportJson() {
    if (!analysis) return;
    const payload = { version: 1, exportedAt: new Date().toISOString(), sessionId: currentSessionId, analysis, chat };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mentorai-${(analysis.title || "sessiya").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(fileInput: File) {
    try {
      const payload = JSON.parse(await fileInput.text());
      if (!payload.analysis) throw new Error("MentorAI JSON fayli tanlandi.");
      setAnalysis(payload.analysis);
      setChat(payload.chat || []);
      setCurrentSessionId(payload.sessionId || `import-${Date.now()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "JSON yuklanmadi.");
    }
  }

  function renderChatTree(node: ChatNode, depth = 0) {
    const children = chat.filter((item) => item.parentId === node.id);
    return (
      <motion.div
        className="branch-node"
        style={{ marginLeft: depth ? 18 : 0 }}
        key={node.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: Math.min(depth * 0.04, 0.3) }}
      >
        {node.role === "assistant" ? (
          <button
            className={`branch-card ${selectedBranchId === node.id ? "active" : ""}`}
            onClick={() => {
              setBranchDiagramSvg("");
              setSelectedBranchId(node.id);
              const branchPath = buildBranchPath(chat, node.id);
              if (branchPath.length > 0) {
                router.push(`/session/${encodeURIComponent(currentSessionId)}/${branchPath.map(encodeURIComponent).join("/")}`);
              }
            }}
          >
            <span>Answer {depth + 1}</span>
            <strong>{node.overview?.title || "Learning branch"}</strong>
            <p>{node.overview?.summary || node.content.slice(0, 180)}</p>
          </button>
        ) : (
          <button className="branch-question" onClick={() => setParentId(node.id)}>
            <span>Question</span>
            <strong>{node.content}</strong>
          </button>
        )}
        {children.length > 0 && <div className="tree-children">
          {children.map((child) => renderChatTree(child, depth + 1))}
        </div>}
      </motion.div>
    );
  }

  const chatRoots = chat.filter((node) =>
    node.parentId === null || !chat.some((item) => item.id === node.parentId),
  );

  return (
    <div className="app-shell">
      {design === "apple" && <canvas ref={glassCanvasRef} className="glass-canvas" aria-hidden="true" />}
      <header className="topbar">
        <button className="brand" onClick={() => { resetWorkspace(); router.push("/"); }}>
          <span className="brand-mark"><BookOpen size={18} /></span>
          <span>Mentor<span>AI</span></span>
        </button>
        <div className="top-actions">
          <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={(event) => event.target.files?.[0] && importJson(event.target.files[0])} />
          <button className="icon-btn" title="JSON yuklash" onClick={() => importRef.current?.click()}><Upload size={16} /></button>
          <button className="icon-btn" title="JSON yuklab olish" onClick={exportJson} disabled={!analysis}><Download size={16} /></button>
          <button className="icon-btn" title="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button className="icon-btn" title="Tizim mavzusi" onClick={() => setTheme("system")}><Palette size={16} /></button>
          <button
            className="icon-btn"
            title={design === "apple" ? "Switch to Standard" : "Switch to Apple Glass"}
            onClick={() => setDesign((value) => value === "apple" ? "standard" : "apple")}
          >
            {design === "apple" ? "A" : "S"}
          </button>
        </div>
      </header>

      <main className={analysis ? "workspace has-result" : "workspace"}>
        {!analysis ? (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="setup-grid">
            <div className="home-composer-wrap">
              <div className="home-greeting"><span className="greeting-mark"><BookOpen size={42} strokeWidth={1.8} /></span> {greeting.split(" ")[0]} <em>{greeting.split(" ")[1]}</em></div>
              <p className="home-subtitle">What would you like to learn or explain?</p>
              <div className="home-composer">
                <textarea
                  rows={3}
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="Ask about a topic, upload a syllabus, or paste an idea..."
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      analyze();
                    }
                  }}
                />
                {file && <div className="composer-file"><FileText size={14} /><span>{file.name}</span><button onClick={() => setFile(null)}><X size={12} /></button></div>}
                {error && <div className="error">{error}</div>}
                <div className="composer-tools">
                  <div className="composer-left">
                    <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.csv,application/pdf,text/plain" hidden onChange={(event) => setFile(event.target.files?.[0] || null)} />
                    <button title="Attach file" onClick={() => fileRef.current?.click()}><Paperclip size={16} /></button>
                    <button title="Add file" onClick={() => fileRef.current?.click()}><Plus size={16} /></button>
                    <select aria-label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)}>
                      <option>General</option><option>Science</option><option>Mathematics</option>
                      <option>History</option><option>Computer Science</option><option>Literature</option>
                    </select>
                  </div>
                  <div className="composer-right">
                    <button className={`web-search ${webSearch ? "active" : ""}`} title="Toggle live web grounding" onClick={() => setWebSearch((value) => !value)}><Globe2 size={14} /> Web</button>
                    <button className="model-pill" title="AI model">Gemini <span>Flash Lite</span></button>
                    <button className="mic-btn" title="Voice input"><Mic size={16} /></button>
                    <button className="send-btn" onClick={analyze} disabled={loading} title="Start analysis">
                      {loading ? <span className="spinner" /> : <ArrowUp size={16} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="quick-actions">
                <button onClick={() => setTopic("Create a complete overview of this topic and organize it into modules.")}><WandSparkles size={14} /> Create overview</button>
                <button onClick={() => setTopic("Explain this concept step by step with diagrams and real examples.")}><Globe2 size={14} /> Explain visually</button>
                <button onClick={() => setTopic("Build a study plan with milestones, quizzes, and practice exercises.")}><BookOpen size={14} /> Make a study plan</button>
                <button onClick={() => { if (importRef.current) importRef.current.click(); }}><Upload size={14} /> Import JSON</button>
              </div>
            </div>
          </motion.section>
        ) : (
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="study-layout">
            <aside className="left-panel">
              {initialBranchId && (
                <button className="new-session" onClick={() => router.push(`/session/${encodeURIComponent(sessionId || "")}`)}>
                  <ArrowUp size={16} /> Back to session
                </button>
              )}
              <button className="new-session" onClick={() => { resetWorkspace(); setTopic(""); setFile(null); setCurrentSessionId(""); router.push("/"); }}><Plus size={16} /> New session</button>
              <div className="panel-label">Current topic</div>
              <div className="current-topic"><span>{analysis.subject}</span><strong>{analysis.title}</strong></div>
              <button className="outline-btn" onClick={exportJson}><Download size={15} /> Save session</button>
            </aside>

            <section
              className="lesson-panel"
              onMouseUp={() => {
                const text = window.getSelection()?.toString().trim() || "";
                if (text.length > 2) setSelectedText(text.slice(0, 500));
              }}
            >
              <div className="lesson-head">
                <div>
                  <span className="subject-badge">{analysis.subject}</span>
                  <h2>{analysis.title}</h2>
                </div>
              </div>
              <div className="summary"><RichContent content={analysis.summary} /></div>
              <nav className="tabs">
                {[
                  ["steps", "Learning steps"], ["diagram", "Diagram"], ["terms", "Key terms"],
                  ["quiz", "Quiz"], ["cards", "Flashcards"], ["tree", "Question tree"],
                ].map(([id, label]) => <button key={id} className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>{label}</button>)}
              </nav>
              {selectedText && (
                <motion.div className="selection-action" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                  <span>{selectedText.length > 120 ? `${selectedText.slice(0, 120)}...` : selectedText}</span>
                  <button onClick={() => {
                    setMessage(`Explain this selection: "${selectedText}"`);
                    setAiMode("chat");
                    setSelectedText("");
                  }}>Ask AI</button>
                  <button onClick={() => setSelectedText("")}>Dismiss</button>
                </motion.div>
              )}

              <motion.div key={activeTab} initial={{ opacity: 0, y: 7, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.22, ease: "easeOut" }}>
              {activeTab === "steps" && <div className="cards">
                {analysis.steps.map((step, index) => <article className="lesson-card" key={index}>
                  <span className="step-number">{index + 1}</span><div><h3>{step.title}</h3><RichContent content={step.content} /><RichContent content={step.example} className="example" />
                    <div className="practice-answer">
                      <label>Practice response</label>
                      <textarea
                        rows={3}
                        placeholder="Write a response, explain a reasoning, or enter a LaTeX expression..."
                        value={practiceAnswers[`practice-${index}`] || ""}
                        onChange={(event) => setPracticeAnswers((current) => ({ ...current, [`practice-${index}`]: event.target.value }))}
                      />
                      <button onClick={() => submitPracticeAnswer(index, `${step.title}: ${step.content}`)}>Submit to AI & database</button>
                    </div>
                  </div>
                </article>)}
              </div>}
              {activeTab === "diagram" && <div className="diagram-card">
                <div className="diagram-source"><strong>Generated visual map</strong></div>
                {diagramSvg ? (
                  <div
                    className="diagram-svg"
                    onMouseUp={(event) => {
                      const target = event.target as SVGElement;
                      const label = target.textContent?.trim();
                      if (label) setSelectedText(label.slice(0, 500));
                    }}
                    dangerouslySetInnerHTML={{ __html: diagramSvg }}
                  />
                ) : (
                  <div className="diagram-loading"><span className="spinner" /> Rendering diagram...</div>
                )}
                {diagramCollectionSvg.length > 0 && (
                  <div className="diagram-collection">
                    {diagramCollectionSvg.map((item) => (
                      <article key={item.title}>
                        <strong>{item.title}</strong>
                        {item.explanation && <p>{item.explanation}</p>}
                        <div className="diagram-svg" dangerouslySetInnerHTML={{ __html: item.svg }} />
                      </article>
                    ))}
                  </div>
                )}
                <details className="diagram-code"><summary>View diagram source</summary><pre>{analysis.diagram}</pre></details>
              </div>}
              {activeTab === "terms" && <div className="term-grid">{analysis.terms.map((term, index) => (
                <article key={index}>
                  <span>{term.term}</span><RichContent content={term.definition} /><RichContent content={term.example} className="term-example" />
                  <button className="term-ask" onClick={() => {
                    setMessage(`Explain the term "${term.term}" in more depth with examples.`);
                    setAiMode("chat");
                  }}>Ask about this term</button>
                </article>
              ))}</div>}
              {activeTab === "quiz" && <div className="quiz-list">{analysis.quiz.map((quiz, index) => <article key={index}>
                <h3>{index + 1}. <RichContent content={quiz.question} /></h3>
                {quiz.options.map((option, optionIndex) => (
                  <button
                    key={optionIndex}
                    className={quizAnswers[`${activeTab}-${index}`] === optionIndex ? "selected" : ""}
                    onClick={() => setQuizAnswers((current) => ({ ...current, [`${activeTab}-${index}`]: optionIndex }))}
                  >
                    <RichContent content={option} />
                  </button>
                ))}
                <button className="quiz-submit" disabled={quizAnswers[`${activeTab}-${index}`] === undefined} onClick={() => submitQuizAnswer(index, quiz)}>
                  Submit answer
                </button>
                {quizResults[`${activeTab}-${index}`] && (
                  <div className={quizResults[`${activeTab}-${index}`].correct ? "quiz-feedback correct" : "quiz-feedback"}>
                    {quizResults[`${activeTab}-${index}`].feedback}
                  </div>
                )}
                <button className="quiz-ask" onClick={() => {
                  setMessage(`Explain this quiz question and why the correct answer is the best choice: "${quiz.question}"`);
                  setAiMode("chat");
                }}>Ask AI to explain</button>
              </article>)}</div>}
              {activeTab === "cards" && <div className="card-grid">{analysis.flashcards.map((card, index) => <article key={index}><strong>{card.front}</strong><RichContent content={card.back} /></article>)}</div>}
              {activeTab === "tree" && <div className="chat-overview">
                {chatRoots.length === 0 ? (
                  <div className="tree-empty">
                    <WandSparkles size={18} />
                    <strong>Your question tree is ready</strong>
                    <p>Ask the AI Mentor a question. Each follow-up creates a new branch.</p>
                  </div>
                ) : (
                  <>
                    <div className="branch-toolbar">
                      <div><strong>{chat.filter((node) => node.role === "assistant").length}</strong><span>branches</span></div>
                      <div><strong>{chat.length}</strong><span>/ 50 nodes</span></div>
                    </div>
                    <div className="branch-layout">
                      <div className="branch-map">{chatRoots.map((root) => renderChatTree(root))}</div>
                      {selectedBranchId && (() => {
                        const selected = chat.find((node) => node.id === selectedBranchId);
                        if (!selected?.overview) return null;
                        return (
                          <article className="branch-overview">
                            <span className="subject-badge">Branch overview</span>
                            <button className="copy-agent-page" onClick={() => {
                              const branchPath = buildBranchPath(chat, selected.id);
                              const url = `${window.location.origin}/session/${encodeURIComponent(currentSessionId)}/${branchPath.map(encodeURIComponent).join("/")}`;
                              navigator.clipboard?.writeText(url);
                            }}>Copy link</button>
                            <button className="open-agent-page" onClick={() => {
                              const branchPath = buildBranchPath(chat, selected.id);
                              const url = `/session/${encodeURIComponent(currentSessionId)}/${branchPath.map(encodeURIComponent).join("/")}`;
                              window.open(url, "_blank", "noopener,noreferrer");
                            }}>Open branch page</button>
                            <div className="branch-admin-actions">
                              <button onClick={() => {
                                setEditingBranchId(selected.id);
                                setBranchEditText(selected.overview?.summary || "");
                              }}>Edit branch</button>
                              <button className="danger" onClick={() => {
                                if (window.confirm("Delete this learning branch?")) void deleteBranch(selected.id);
                              }}>Delete</button>
                            </div>
                            {editingBranchId === selected.id && (
                              <div className="branch-editor">
                                <label>Edit summary and learning context</label>
                                <textarea rows={5} value={branchEditText} onChange={(event) => setBranchEditText(event.target.value)} />
                                <div>
                                  <button onClick={() => saveBranchEdit(selected.id, selected.overview?.title || "Learning branch")}>AI review & save</button>
                                  <button onClick={() => setEditingBranchId(null)}>Cancel</button>
                                </div>
                              </div>
                            )}
                            <h2>{selected.overview.title}</h2>
                            <p className="branch-summary">{selected.overview.summary}</p>
                            {selected.overview.steps.length > 0 && <div className="branch-steps">
                              {selected.overview.steps.map((step, index) => (
                                <section key={`${step.title}-${index}`}>
                                  <span>{index + 1}</span>
                                  <div><strong>{step.title}</strong><p>{step.content}</p></div>
                                </section>
                              ))}
                            </div>}
                            {branchDiagramSvg && (
                              <div
                                className="diagram-svg"
                                onMouseUp={(event) => {
                                  const target = event.target as SVGElement;
                                  const label = target.textContent?.trim();
                                  if (label) setSelectedText(label.slice(0, 500));
                                }}
                                dangerouslySetInnerHTML={{ __html: branchDiagramSvg }}
                              />
                            )}
                            {selected.overview.relatedQuestions.length > 0 && <div className="related-questions">
                              <strong>Continue this branch</strong>
                              {selected.overview.relatedQuestions.map((question) => (
                                <button key={question} onClick={() => {
                                  setMessage(question);
                                  setParentId(selected.id);
                                  setActiveTab("tree");
                                }}>{question}</button>
                              ))}
                            </div>}
                          </article>
                        );
                      })()}
                    </div>
                  </>
                )}
              </div>}
              </motion.div>
            </section>

            <aside
              className={`chat-panel chat-dock-${chatDock}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const dropped = event.dataTransfer.files?.[0];
                if (dropped) setChatFile(dropped);
              }}
            >
              <div className="chat-head">
                <div className="mode-switch">
                  <button className={aiMode === "chat" ? "active" : ""} onClick={() => setAiMode("chat")}>Chat</button>
                  <button className={aiMode === "agent" ? "active" : ""} onClick={() => setAiMode("agent")}>Agent</button>
                </div>
                <div className="chat-menu">
                  <button className={chatDock === "panel" ? "active" : ""} onClick={() => setChatDock("panel")} title="Dock sidebar">Sidebar</button>
                  <button className={chatDock === "floating" ? "active" : ""} onClick={() => setChatDock("floating")} title="Floating chat">Float</button>
                  <button className={chatDock === "fullscreen" ? "active" : ""} onClick={() => setChatDock("fullscreen")} title="Fullscreen chat">Fullscreen</button>
                  <button onClick={resetChat} title="Clear conversation"><X size={15} /></button>
                </div>
              </div>
              <div className="chat-tree">
                {chat.length === 0 && <div className="chat-empty"><WandSparkles size={18} /><strong>What needs a deeper explanation?</strong><span>Ask follow-ups and explore branches.</span></div>}
                {chat.map((node, index) => <div key={node.id} className={`chat-node ${node.role}`}>
                  {node.role === "assistant" && <button className="branch-btn" onClick={() => { setBranchDiagramSvg(""); setSelectedBranchId(node.id); setActiveTab("tree"); }} title="Open branch overview"><Plus size={12} /></button>}
                  {node.role === "assistant" ? (
                    <RichContent content={node.overview?.summary || node.overview?.title || node.content} />
                  ) : (
                    <RichContent content={node.content} />
                  )}
                  {index === chat.length - 1 && node.role === "assistant" && <div className="parallel-actions">
                    {(node.followUps?.length ? node.followUps : (aiMode === "chat" ? ["Explain simply", "Give a real example", "Summarize 3 key points"] : [])).map((prompt) => <button key={prompt} onClick={() => { setMessage(prompt); setParentId(node.parentId); }}>{prompt}</button>)}
                  </div>}
                </div>)}
              </div>
              <div className="chat-compose">
                {parentId && <button className="branch-context" onClick={() => setParentId(null)}>Continue from root</button>}
                {chatFile && (
                  <div className="chat-file-chip"><FileText size={13} /><span>{chatFile.name}</span><button onClick={() => setChatFile(null)}><X size={12} /></button></div>
                )}
                <div>
                  <input
                    ref={chatFileRef}
                    type="file"
                    accept=".pdf,.txt,.md,.csv,application/pdf,text/plain"
                    hidden
                    onChange={(event) => setChatFile(event.target.files?.[0] || null)}
                  />
                  <button className="chat-plus" onClick={() => chatFileRef.current?.click()} title="Attach file"><Plus size={15} /></button>
                  <textarea rows={2} value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendChat(); } }} placeholder="Ask a follow-up..." />
                  <button onClick={() => sendChat()}><ArrowUp size={16} /></button>
                </div>
              </div>
            </aside>
          </motion.section>
        )}
      </main>
    </div>
  );
}
