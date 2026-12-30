"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

export type RichContentProps = {
  content: string;
  className?: string;
};

export default function RichContent({ content, className = "" }: RichContentProps) {
  return (
    <div className={`rich-content ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          input: (props) => (
            <input {...props} disabled={props.disabled !== true} className="rich-checkbox" />
          ),
          table: ({ children }) => (
            <div className="rich-table-wrap"><table>{children}</table></div>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
