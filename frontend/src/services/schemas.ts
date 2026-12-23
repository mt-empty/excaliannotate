import { z } from 'zod';

export const HighlightAnnotationSchema = z.object({
  type: z.literal('highlight'),
  id: z.string(),
  color: z.string(),
  text: z.string(),
  selector: z.object({
    exact: z.string(),
    prefix: z.string(),
    suffix: z.string(),
    blockSelector: z.string(),
  }),
});

export const DrawingAnnotationSchema = z.object({
  type: z.literal('drawing'),
  canvas: z.string(),
});

export const AnnotationSchema = z.discriminatedUnion('type', [
  HighlightAnnotationSchema,
  DrawingAnnotationSchema,
]);

/** The earliest highlights were saved with only their text. Fill in the rest so they still open. */
function upgradeHighlight(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const { type, text } = value as Record<string, unknown>;
  if (type !== 'highlight' || typeof text !== 'string') return value;
  if ('color' in value || 'selector' in value) return value;
  return {
    ...value,
    color: 'yellow',
    selector: { exact: text, prefix: '', suffix: '', blockSelector: 'body' },
  };
}

export const GetSessionResponseSchema = z.object({
  session_id: z.string(),
  original_url: z.string(),
  html_snapshot: z.string(),
  annotations: z.array(z.preprocess(upgradeHighlight, AnnotationSchema)),
  created_at: z.string(),
});

export const CreateSessionResponseSchema = z.object({
  session_id: z.string(),
});

export const SaveAnnotationsResponseSchema = z.object({
  ok: z.boolean(),
  share_url: z.string().optional(),
});

// Derived TypeScript types — schemas are the single source of truth
export type HighlightAnnotation = z.infer<typeof HighlightAnnotationSchema>;
export type DrawingAnnotation = z.infer<typeof DrawingAnnotationSchema>;
export type Annotation = z.infer<typeof AnnotationSchema>;
export type GetSessionResponse = z.infer<typeof GetSessionResponseSchema>;
export type CreateSessionResponse = z.infer<typeof CreateSessionResponseSchema>;
export type SaveAnnotationsResponse = z.infer<typeof SaveAnnotationsResponseSchema>;
