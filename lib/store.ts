"use client";

import { create } from "zustand";
import type { MentorData } from "./analysis";

export type ChatNode = {
  id: string;
  role: "user" | "assistant";
  content: string;
  parentId: string | null;
  children: string[];
  overview?: {
    title: string;
    summary: string;
    steps: Array<{ title: string; content: string }>;
    diagram: string;
    diagrams?: Array<{ title: string; diagram: string; explanation: string }>;
    terms?: Array<{ term: string; definition: string; example: string }>;
    quiz?: Array<{ question: string; options: string[]; answer: number; explanation: string }>;
    flashcards?: Array<{ front: string; back: string }>;
    relatedQuestions: string[];
  };
  followUps?: string[];
};

type WorkspaceState = {
  analysis: MentorData | null;
  chat: ChatNode[];
  setAnalysis: (analysis: MentorData) => void;
  setChat: (chat: ChatNode[]) => void;
  addChat: (node: ChatNode) => void;
  resetChat: () => void;
  resetWorkspace: () => void;
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  analysis: null,
  chat: [],
  setAnalysis: (analysis) => set({ analysis }),
  setChat: (chat) => set({ chat }),
  addChat: (node) => set((state) => {
    if (state.chat.length >= 50) return { chat: state.chat };
    const chat = [...state.chat.map((item) =>
      item.id === node.parentId ? { ...item, children: [...item.children, node.id] } : item,
    ), node];
    return { chat: chat.slice(-50) };
  }),
  resetChat: () => set({ chat: [] }),
  resetWorkspace: () => set({ analysis: null, chat: [] }),
}));
