import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  applicationName: "MentorAI",
  title: {
    default: "MentorAI - AI Learning Mentor",
    template: "%s | MentorAI",
  },
  description: "Turn complex topics and documents into clear, visual, interactive learning experiences.",
  keywords: [
    "AI mentor",
    "AI tutor",
    "PDF learning",
    "document analysis",
    "visual learning",
    "interactive diagrams",
    "flashcards",
    "quiz generator",
  ],
  authors: [{ name: "MentorAI" }],
  creator: "MentorAI",
  publisher: "MentorAI",
  category: "education",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    ],
    shortcut: "/favicon-32x32.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "MentorAI",
    title: "MentorAI - AI Learning Mentor",
    description: "Upload documents or explore a topic with AI-generated steps, diagrams, quizzes, flashcards, and branching explanations.",
    url: "/",
    images: [
      {
        url: "/og-image.jpeg",
        secureUrl: "/og-image.jpeg",
        type: "image/jpeg",
        width: 1200,
        height: 630,
        alt: "MentorAI AI-powered personalized learning platform",
      },
      {
        url: "/og-image.png",
        secureUrl: "/og-image.png",
        type: "image/png",
        width: 1200,
        height: 630,
        alt: "MentorAI AI-powered personalized learning platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MentorAI - AI Learning Mentor",
    description: "Complex topics become clear through interactive diagrams, steps, quizzes, and question trees.",
    images: ["/og-image.jpeg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1117" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
