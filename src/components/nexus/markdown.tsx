import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { copyToClipboard } from "@/lib/message-composer";
import { cn } from "@/lib/utils";

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\([^)\s]+\))|(https?:\/\/[^\s<>()]+)/g;
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link) {
        nodes.push(
          <a key={key} href={link[2]} target="_blank" rel="noreferrer noopener">
            {link[1]}
          </a>,
        );
      } else nodes.push(token);
    } else {
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noreferrer noopener">
          {token}
        </a>,
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="code-shell" dir="ltr">
      <pre>
        <code>{code}</code>
      </pre>
      <button
        type="button"
        className="code-copy"
        onClick={() => {
          void copyToClipboard(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          });
        }}
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {language || "code"}
      </button>
    </div>
  );
}

function TextBlock({ text, keyPrefix }: { text: string; keyPrefix: string }) {
  const lines = text.split("\n");
  const nodes: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let index = 0;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const value = paragraph.join("\n");
    nodes.push(<p key={`${keyPrefix}-p-${index++}`}>{inline(value, `${keyPrefix}-${index}`)}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, itemIndex) => (
      <li key={`${keyPrefix}-li-${itemIndex}`}>{inline(item, `${keyPrefix}-li-${itemIndex}`)}</li>
    ));
    nodes.push(
      list.ordered ? (
        <ol key={`${keyPrefix}-ol-${index++}`}>{items}</ol>
      ) : (
        <ul key={`${keyPrefix}-ul-${index++}`}>{items}</ul>
      ),
    );
    list = null;
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = (heading[1] ?? "#").length;
      const content = inline(heading[2] ?? "", `${keyPrefix}-h-${index}`);
      const key = `${keyPrefix}-h-${index++}`;
      nodes.push(
        level === 1 ? (
          <h1 key={key}>{content}</h1>
        ) : level === 2 ? (
          <h2 key={key}>{content}</h2>
        ) : (
          <h3 key={key}>{content}</h3>
        ),
      );
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushParagraph();
      flushList();
      nodes.push(<hr key={`${keyPrefix}-hr-${index++}`} />);
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      flushParagraph();
      flushList();
      nodes.push(
        <blockquote key={`${keyPrefix}-q-${index++}`}>
          {inline(quote[1] ?? "", `${keyPrefix}-q`)}
        </blockquote>,
      );
      continue;
    }
    const unordered = /^[-*]\s+(.*)$/.exec(line);
    const ordered = /^\d+\.\s+(.*)$/.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      const isOrdered = Boolean(ordered);
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      list.items.push((unordered?.[1] ?? ordered?.[1]) as string);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return <>{nodes}</>;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const parts: ReactNode[] = [];
  const pattern = /```([\w+-]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) {
      parts.push(
        <TextBlock
          key={`text-${index++}`}
          text={text.slice(last, match.index)}
          keyPrefix={`t-${index}`}
        />,
      );
    }
    parts.push(
      <CodeBlock
        key={`code-${index++}`}
        language={match[1] ?? ""}
        code={(match[2] ?? "").replace(/\n$/, "")}
      />,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push(<TextBlock key={`text-${index++}`} text={text.slice(last)} keyPrefix="tail" />);
  }
  return (
    <div dir="auto" className={cn("msg-text", className)}>
      {parts}
    </div>
  );
}
