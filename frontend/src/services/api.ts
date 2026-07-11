import { z } from 'zod';
import {
  GetSessionResponseSchema,
  CreateSessionResponseSchema,
  SaveAnnotationsResponseSchema,
} from './schemas';

// Re-export all types so existing imports keep working
export type {
  HighlightAnnotation,
  DrawingAnnotation,
  Annotation,
  GetSessionResponse,
  CreateSessionResponse,
  SaveAnnotationsResponse,
} from './schemas';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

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
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), 15_000);

    // Combine caller signal with our timeout signal
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      const response = await fetch(url, {
        ...options,
        signal: combinedSignal,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      });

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
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unknown error occurred');
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async createSession(url: string) {
    return this.request('/api/sessions/from-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }, CreateSessionResponseSchema);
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
