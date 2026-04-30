import type { Annotation } from '../services/schemas';

export interface LocalDraft {
  version: 1;
  sessionId: string;
  annotations: Annotation[];
  updatedAt: string;
}

export function draftStorageKey(sessionId: string): string {
  return `excaliannotate:draft:${sessionId}`;
}

export function serializeDraft(sessionId: string, annotations: Annotation[]): string {
  const payload: LocalDraft = {
    version: 1,
    sessionId,
    annotations,
    updatedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload);
}

export function parseDraft(raw: string | null): LocalDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalDraft>;
    if (parsed.version !== 1) return null;
    if (typeof parsed.sessionId !== 'string') return null;
    if (!Array.isArray(parsed.annotations)) return null;
    if (typeof parsed.updatedAt !== 'string') return null;
    return parsed as LocalDraft;
  } catch {
    return null;
  }
}

export function annotationsEqual(a: Annotation[], b: Annotation[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
