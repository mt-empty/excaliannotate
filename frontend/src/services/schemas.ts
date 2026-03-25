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

export const GetSessionResponseSchema = z.object({
  session_id: z.string(),
  original_url: z.string(),
  html_snapshot: z.string(),
  annotations: z.array(AnnotationSchema),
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
