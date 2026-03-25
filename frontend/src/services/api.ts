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
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      });

      if (!response.ok) {
        const error: ApiError = await response.json();
        throw new Error(error.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      return schema ? schema.parse(data) : (data as T);
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unknown error occurred');
    }
  }

  async createSession(url: string) {
    return this.request('/api/sessions/from-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }, CreateSessionResponseSchema);
  }

  async getSession(sessionId: string) {
    return this.request(`/api/sessions/${sessionId}`, undefined, GetSessionResponseSchema);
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
