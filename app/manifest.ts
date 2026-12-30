import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MentorAI",
    short_name: "MentorAI",
    description: "AI-powered personalized learning with documents, diagrams, quizzes, and branching explanations.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1117",
    theme_color: "#2563eb",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
