export interface ChatImage {
  mimeType: string;
  data: string; // base64
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
  images?: ChatImage[];
}

export interface ProviderConfig {
  provider: string;
  model: string;
  baseUrl?: string;
  apiKey?: string;
}

export interface ProviderStatus {
  provider: string;
  model: string;
  configured: boolean;
  healthy: boolean;
  error?: string;
}

export interface AIProvider {
  name: string;
  chat(
    messages: ChatMessage[],
    options?: { temperature?: number; signal?: AbortSignal }
  ): AsyncGenerator<string, void, unknown>;
  listModels?(): Promise<string[]>;
  healthCheck?(): Promise<ProviderStatus>;
}

export class ProviderError extends Error {
  code: "not_configured" | "rate_limit" | "network" | "invalid_key" | "timeout" | "unknown";
  constructor(message: string, code: ProviderError["code"] = "unknown") {
    super(message);
    this.name = "ProviderError";
    this.code = code;
  }
}
