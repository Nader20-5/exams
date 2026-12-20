'use client';

import { AlertTriangle, Info } from 'lucide-react';
import type { StorageStatus } from '@/lib/types';

export function StorageBanner({ storage }: { storage: StorageStatus }) {
  if (!storage.warning) return null;
  const isError = storage.mode === 'vercel-unconfigured';

  return (
    <div
      className="mb-5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm leading-relaxed"
      style={{
        background: isError ? 'var(--bad-bg)' : 'var(--info-bg)',
        color: isError ? 'var(--bad-ink)' : 'var(--info-ink)',
        border: `1px solid ${isError ? 'color-mix(in srgb, var(--bad) 28%, transparent)' : 'transparent'}`,
      }}
    >
      {isError ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{storage.warning}</span>
    </div>
  );
}
