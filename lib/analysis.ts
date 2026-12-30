export type MentorData = {
  title: string;
  subject: string;
  summary: string;
  steps: Array<{ title: string; content: string; example: string }>;
  terms: Array<{ term: string; definition: string; example: string }>;
  diagram: string;
  quiz: Array<{ question: string; options: string[]; answer: number; explanation: string }>;
  flashcards: Array<{ front: string; back: string }>;
  diagrams?: Array<{ title: string; diagram: string; explanation: string }>;
};

export const fallbackAnalysis = (topic: string, subject: string): MentorData => ({
  title: topic || "Yangi o‘rganish sessiyasi",
  subject,
  summary: "Bu mavzu AI kaliti ulanmaganda ko‘rsatish uchun tayyor demo rejimda ochildi.",
  steps: [
    { title: "Asosiy g‘oya", content: "Avval mavzuning asosiy atamasini va nima uchun muhimligini aniqlang.", example: "Hayotiy misol bilan o‘ylab ko‘ring." },
    { title: "Bosqichma-bosqich", content: "Jarayonni kichik va tartibli bosqichlarga bo‘ling.", example: "Har bir bosqichda bir savolga javob bering." },
    { title: "Mustahkamlash", content: "Misol va test yordamida tushunchani tekshiring.", example: "O‘zingiz hech yordam olmadan tushuntirib ko‘ring." },
  ],
  terms: [{ term: "MentorAI", definition: "Mavzularni oddiy tilda tushuntiruvchi AI mentor.", example: "Murakkab kitobni sodda ko‘rinishga aylantiradi." }],
  diagram: "flowchart TD\n  A[Mavzu] --> B[Asosiy g'oya]\n  B --> C[Misollar]\n  C --> D[Test]",
  quiz: [{ question: "Quyidagilardan qaysi biri o‘rganishni mustahkamlaydi?", options: ["Faqat o‘qish", "Misollar va test", "Vaqt sarflash"], answer: 1, explanation: "Amaliy savollar o‘rganilgan bilimni tekshiradi." }],
  flashcards: [{ front: "Mavzu nima?", back: "Oddiy so‘zlar bilan tushuntirilgan asosiy g‘oya." }],
});
