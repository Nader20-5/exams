'use client';

import { Fragment, type ReactNode } from 'react';
import { parseMathTokens, type MathNode } from '@/lib/math-format';

function RadicalSvg() {
  return (
    <svg
      className="sg"
      viewBox="0 0 10 20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M10 12 L8 10.5 L5 19 L0 0.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function renderNodes(nodes: MathNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{node.value}</Fragment>;
      case 'fr':
        return (
          <span key={key} className="fr">
            <span className="n">{renderNodes(node.num, `${key}n`)}</span>
            <span className="d">{renderNodes(node.den, `${key}d`)}</span>
          </span>
        );
      case 'mx':
        return (
          <span key={key} className="mx">
            {renderNodes(node.whole, `${key}w`)}
            <span className="fr">
              <span className="n">{renderNodes(node.num, `${key}n`)}</span>
              <span className="d">{renderNodes(node.den, `${key}d`)}</span>
            </span>
          </span>
        );
      case 'rt':
        return (
          <span key={key} className="rt">
            <RadicalSvg />
            <span className="rd">{renderNodes(node.radicand, `${key}r`)}</span>
          </span>
        );
      case 'nrt':
        return (
          <span key={key} className="rt">
            <span className="ix">{renderNodes(node.index, `${key}i`)}</span>
            <RadicalSvg />
            <span className="rd">{renderNodes(node.radicand, `${key}r`)}</span>
          </span>
        );
      case 'sup':
        return (
          <sup key={key} className="math-sup">
            {renderNodes(node.content, `${key}s`)}
          </sup>
        );
      case 'ng':
        return (
          <span key={key} className="ng">
            {renderNodes(node.content, `${key}g`)}
          </span>
        );
    }
  });
}

export function CodeBlock({ code }: { code: string }) {
  return (
    <pre
      dir="ltr"
      className="my-2.5 overflow-x-auto rounded-xl px-4 py-3 text-left font-mono text-[13px] leading-relaxed"
      style={{
        background: '#132638',
        color: '#e6f6f2',
        border: '1px solid var(--line)',
      }}
    >
      <code>{code}</code>
    </pre>
  );
}

export function MathText({ text, className }: { text: string; className?: string }) {
  if (!text.includes('```')) {
    const nodes = parseMathTokens(text);
    const hasNewline = text.includes('\n');
    return (
      <span className={`${hasNewline ? 'whitespace-pre-line ' : ''}${className ?? ''}`}>
        {renderNodes(nodes, 'm')}
      </span>
    );
  }

  const segments = text.split('```');
  return (
    <span className={`block ${className ?? ''}`}>
      {segments.map((seg, i) => {
        if (i % 2 === 1) {
          return <CodeBlock key={`code-${i}`} code={seg.trim()} />;
        }
        const trimmed = seg.trim();
        if (!trimmed) return null;
        return (
          <span key={`txt-${i}`} className="block whitespace-pre-line">
            {renderNodes(parseMathTokens(trimmed), `m${i}`)}
          </span>
        );
      })}
    </span>
  );
}
