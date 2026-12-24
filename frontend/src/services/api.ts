import type { z } from 'zod';
import { CreateSessionResponseSchema, GetSessionResponseSchema, SaveAnnotationsResponseSchema } from './schemas';

// Re-export all types so existing imports keep working
export type {
  Annotation,
  CreateSessionResponse,
  DrawingAnnotation,
  GetSessionResponse,
  HighlightAnnotation,
  SaveAnnotationsResponse,
} from './schemas';

/** Same origin by default: in development, Vite passes `/api` on to the backend. */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/** How long to wait for a response to start. A large snapshot can take longer to download. */
const REQUEST_TIMEOUT_MS = 15_000;
/** The backend waits up to 30s (by default) for a snapshot, so outlast it. */
const CAPTURE_TIMEOUT_MS = 60_000;

export interface ApiError {
  error: string;
}

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options?: RequestInit,
    schema?: z.ZodType<T>,
    signal?: AbortSignal,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

    // Combine caller signal with our timeout signal
    const combinedSignal = signal ? AbortSignal.any([signal, timeoutController.signal]) : timeoutController.signal;

    try {
      const response = await fetch(url, {
        ...options,
        signal: combinedSignal,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMsg = `HTTP ${response.status}`;
        try {
          const body: ApiError = await response.json();
          errorMsg = body.error || errorMsg;
        } catch {
          // Response body is not JSON; fall back to HTTP status
        }
        throw new Error(errorMsg);
      }

      const data = await response.json();
      return schema ? schema.parse(data) : (data as T);
    } catch (error) {
      if (timeoutController.signal.aborted) {
        throw new Error('The server took too long to respond');
      }
      if (error instanceof TypeError) {
        // fetch() reports every network failure this way
        throw new Error('Can’t reach the server', { cause: error });
      }
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unknown error occurred');
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async createSession(url: string, signal?: AbortSignal) {
    return this.request(
      '/api/sessions/from-url',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      },
      CreateSessionResponseSchema,
      signal,
      CAPTURE_TIMEOUT_MS,
    );
  }

  async getSession(sessionId: string, signal?: AbortSignal) {
    return this.request(`/api/sessions/${sessionId}`, undefined, GetSessionResponseSchema, signal);
  }

  async saveAnnotations(sessionId: string, annotations: import('./schemas').Annotation[]) {
    return this.request(
      `/api/sessions/${sessionId}/annotations`,
      {
        method: 'POST',
        body: JSON.stringify({ annotations }),
      },
      SaveAnnotationsResponseSchema,
    );
  }

  async healthCheck(): Promise<{ status: string }> {
    return this.request<{ status: string }>('/health');
  }
}

export const apiClient = new ApiClient();
