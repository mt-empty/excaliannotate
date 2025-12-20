const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export interface CreateSessionRequest {
  url: string;
}

export interface CreateSessionResponse {
  session_id: string;
}

export interface GetSessionResponse {
  session_id: string;
  original_url: string;
  html_snapshot: string;
  annotations: unknown[];
  created_at: string;
}

export interface SaveAnnotationsRequest {
  annotations: unknown[];
}

export interface SaveAnnotationsResponse {
  ok: boolean;
  share_url?: string;
}

export interface ApiError {
  error: string;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options?: RequestInit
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

      return await response.json();
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unknown error occurred');
    }
  }

  async createSession(url: string): Promise<CreateSessionResponse> {
    return this.request<CreateSessionResponse>('/api/sessions/from-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  }

  async getSession(sessionId: string): Promise<GetSessionResponse> {
    return this.request<GetSessionResponse>(`/api/sessions/${sessionId}`);
  }

  async saveAnnotations(
    sessionId: string,
    annotations: unknown[]
  ): Promise<SaveAnnotationsResponse> {
    return this.request<SaveAnnotationsResponse>(
      `/api/sessions/${sessionId}/annotations`,
      {
        method: 'POST',
        body: JSON.stringify({ annotations }),
      }
    );
  }

  async healthCheck(): Promise<{ status: string }> {
    return this.request<{ status: string }>('/health');
  }
}

export const apiClient = new ApiClient();
