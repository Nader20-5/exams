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

export function MathText({ text, className }: { text: string; className?: string }) {
  const nodes = parseMathTokens(text);
  return <span className={className}>{renderNodes(nodes, 'm')}</span>;
}
