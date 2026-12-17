"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy } from "lucide-react";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-btn flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-xs text-gray-300 hover:bg-white/20"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      aria-label="Copy code"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function Markdown({ content }: { content: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre({ children }) {
            // Extract raw code text for the copy button
            let codeText = "";
            const extract = (node: React.ReactNode): void => {
              if (typeof node === "string") codeText += node;
              else if (Array.isArray(node)) node.forEach(extract);
              else if (node && typeof node === "object" && "props" in node) {
                extract((node as { props: { children?: React.ReactNode } }).props.children);
              }
            };
            extract(children);
            return (
              <div className="code-block">
                <CopyButton text={codeText} />
                <pre>{children}</pre>
              </div>
            );
          },
          a({ href, children }) {
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
