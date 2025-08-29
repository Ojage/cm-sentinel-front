// src/lib/apiClient.ts
import type {
  DomainInspectionRequest,
  DomainInspectionResponse,
  ApiResponse,
  ApiError,
} from "./types";

/** Configuration constants */
const DEFAULT_TIMEOUT_MS = 120_000; // Increased to 2 minutes for domain inspection
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const REQUEST_ID_HEADER = 'X-Request-ID';

/** Debug logging helper */
const DEBUG = import.meta.env.DEV || import.meta.env.VITE_DEBUG_API === 'true';
const log = DEBUG ? console.log.bind(console, '[ApiClient]') : () => {};

/** HTTP status codes for better error handling */
const HTTP_STATUS = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const;

/** Retry configuration */
interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  retryableStatusCodes: number[];
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: MAX_RETRIES,
  baseDelay: RETRY_DELAY_MS,
  maxDelay: 10000,
  retryableStatusCodes: [
    HTTP_STATUS.TOO_MANY_REQUESTS,
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    HTTP_STATUS.BAD_GATEWAY,
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    HTTP_STATUS.GATEWAY_TIMEOUT,
  ],
};

/** Request options interface */
interface RequestOptions {
  signal?: AbortSignal;
  timeout?: number;
  retryConfig?: Partial<RetryConfig>;
  headers?: Record<string, string>;
}

export class ApiClient {
  private readonly baseUrl: string;
  private controller: AbortController | null = null;
  private readonly retryConfig: RetryConfig;

  constructor(
    baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://192.168.43.207:5001/api",
    retryConfig: Partial<RetryConfig> = {}
  ) {
    // Validate and normalize base URL
    if (!baseUrl) {
      throw new Error("Base URL is required");
    }
    
    try {
      const url = new URL(baseUrl);
      this.baseUrl = url.toString().replace(/\/+$/, "");
    } catch (error) {
      throw new Error(`Invalid base URL: ${baseUrl}`);
    }

    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Inspect a domain with comprehensive error handling and retries
   */
  async inspectDomain(
    request: DomainInspectionRequest,
    options: RequestOptions = {}
  ): Promise<ApiResponse<DomainInspectionResponse>> {
    const requestId = this.generateRequestId();
    log(`Starting domain inspection for: ${request.domain} (${requestId})`);

    // Validate request
    const validationError = this.validateRequest(request);
    if (validationError) {
      log(`Validation error: ${validationError}`);
      return {
        success: false,
        error: {
          message: validationError,
          code: "VALIDATION_ERROR",
        },
      };
    }

    // Cancel any existing request
    this.cancelRequest();
    
    const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    const retryConfig = { ...this.retryConfig, ...options.retryConfig };
    
    log(`Using timeout: ${timeout}ms, max retries: ${retryConfig.maxRetries}`);

    for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
      log(`Attempt ${attempt + 1}/${retryConfig.maxRetries + 1} for ${request.domain}`);
      
      // Create fresh controller for each attempt
      this.controller = new AbortController();
      let timeoutId: NodeJS.Timeout | number | undefined;
      
      try {
        // Set up timeout - but don't abort immediately, give some buffer
        timeoutId = setTimeout(() => {
          log(`Request timeout after ${timeout}ms for ${request.domain}`);
          if (this.controller && !this.controller.signal.aborted) {
            this.controller.abort();
          }
        }, timeout);
        
        const signal = this.mergeSignals(this.controller.signal, options.signal);
        const headers = this.buildHeaders(requestId, options.headers);

        log(`Making request to: ${this.baseUrl}/inspect`);
        log(`Headers:`, headers);

        // Check if signal is already aborted before fetch
        if (signal.aborted) {
          log(`Signal already aborted before fetch for ${request.domain}`);
          clearTimeout(timeoutId);
          this.controller = null;
          return {
            success: false,
            error: { message: "Request was cancelled before starting", code: "ABORTED" },
          };
        }

        const fetchStartTime = Date.now();
        const response = await fetch(`${this.baseUrl}/inspect`, {
          method: "POST",
          headers,
          body: JSON.stringify(request),
          signal,
        });
        
        const fetchDuration = Date.now() - fetchStartTime;
        log(`Fetch completed in ${fetchDuration}ms with status: ${response.status}`);

        clearTimeout(timeoutId);

        // Handle successful response
        if (response.ok) {
          log(`Successful response for ${request.domain}`);
          const result = await this.parseResponse(response);
          this.controller = null;
          return result;
        }

        // Check if we should retry
        const shouldRetry = attempt < retryConfig.maxRetries && 
          retryConfig.retryableStatusCodes.includes(response.status);

        log(`Response not OK (${response.status}), should retry: ${shouldRetry}`);

        if (!shouldRetry) {
          const errorText = await this.safeText(response);
          log(`Final error response: ${errorText}`);
          this.controller = null;
          return this.createErrorResponse(response, errorText);
        }

        // Wait before retry with exponential backoff
        if (attempt < retryConfig.maxRetries) {
          const delay = this.calculateRetryDelay(attempt, retryConfig, response);
          log(`Retrying after ${delay}ms delay`);
          await this.sleep(delay);
        }

      } catch (error) {
        clearTimeout(timeoutId);
        log(`Caught error on attempt ${attempt + 1}:`, error);

        // Check the specific error type
        if (error instanceof DOMException) {
          log(`DOMException: ${error.name} - ${error.message}`);
          
          if (error.name === "AbortError") {
            // Check if this was a timeout or external cancellation
            const wasTimeout = !options.signal?.aborted;
            const errorMessage = wasTimeout 
              ? `Request timed out after ${timeout}ms` 
              : "Request was cancelled";
            const errorCode = wasTimeout ? "TIMEOUT" : "ABORTED";
            
            log(`Abort reason: ${wasTimeout ? 'timeout' : 'external cancellation'}`);
            
            // Don't retry timeouts on the last attempt
            if (wasTimeout && attempt === retryConfig.maxRetries) {
              this.controller = null;
              return {
                success: false,
                error: { message: errorMessage, code: errorCode },
              };
            }
            
            // For external cancellations, return immediately
            if (!wasTimeout) {
              this.controller = null;
              return {
                success: false,
                error: { message: errorMessage, code: errorCode },
              };
            }
          }
        }

        // Handle other fetch errors (network issues, etc.)
        if (error instanceof TypeError && error.message.includes('fetch')) {
          log(`Network error: ${error.message}`);
          
          // Don't retry network errors on the last attempt
          if (attempt === retryConfig.maxRetries) {
            this.controller = null;
            return {
              success: false,
              error: { 
                message: `Network error: ${error.message}`, 
                code: "NETWORK_ERROR" 
              },
            };
          }
        }

        // For other errors on the last attempt
        if (attempt === retryConfig.maxRetries) {
          this.controller = null;
          return this.createNetworkErrorResponse(error);
        }

        // Wait before retry
        const delay = this.calculateRetryDelay(attempt, retryConfig);
        log(`Retrying after error in ${delay}ms`);
        await this.sleep(delay);
      }
    }

    // This should never be reached, but TypeScript needs it
    this.controller = null;
    log(`Max retries exceeded for ${request.domain}`);
    return {
      success: false,
      error: { message: "Maximum retries exceeded", code: "MAX_RETRIES_EXCEEDED" },
    };
  }

  /**
   * Cancel any in-flight request
   */
  cancelRequest(): void {
    if (this.controller && !this.controller.signal.aborted) {
      this.controller.abort();
    }
    this.controller = null;
  }

  /**
   * Get the current base URL
   */
  getBaseUrl(): string {
    return this.baseUrl;
  }

  /**
   * Test the connection to the API endpoint
   */
  async testConnection(): Promise<{ success: boolean; message: string; duration?: number }> {
    const startTime = Date.now();
    log('Testing connection to API endpoint...');
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout for test
      
      const response = await fetch(`${this.baseUrl}/health`, {
        method: "GET",
        headers: { "User-Agent": "DomainInspector/1.0" },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;
      
      if (response.ok) {
        log(`Connection test successful in ${duration}ms`);
        return { 
          success: true, 
          message: `Connected successfully (${response.status})`,
          duration 
        };
      } else {
        log(`Connection test failed with status: ${response.status}`);
        return { 
          success: false, 
          message: `Server responded with ${response.status}`,
          duration 
        };
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      log('Connection test failed:', error);
      
      if (error instanceof DOMException && error.name === "AbortError") {
        return { 
          success: false, 
          message: "Connection test timed out",
          duration 
        };
      }
      
      return { 
        success: false, 
        message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        duration 
      };
    }
  }

  /**
   * Check if there's an active request
   */
  isRequestActive(): boolean {
    return this.controller !== null && !this.controller.signal.aborted;
  }

  private validateRequest(request: DomainInspectionRequest): string | null {
    if (!request) {
      return "Request object is required";
    }

    if (!request.domain) {
      return "Domain is required";
    }

    if (typeof request.domain !== "string") {
      return "Domain must be a string";
    }

    if (request.domain.trim().length === 0) {
      return "Domain cannot be empty";
    }

    // Basic domain validation
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!domainRegex.test(request.domain.trim())) {
      return "Invalid domain format";
    }

    return null;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private buildHeaders(requestId: string, customHeaders?: Record<string, string>): Record<string, string> {
    const headers = {
      "Content-Type": "application/json",
      [REQUEST_ID_HEADER]: requestId,
      "User-Agent": "DomainInspector/1.0",
      ...customHeaders,
    };

    return headers;
  }

  private mergeSignals(primary: AbortSignal, secondary?: AbortSignal): AbortSignal {
    if (!secondary) {
      log(`Using primary signal only, aborted: ${primary.aborted}`);
      return primary;
    }
    
    log(`Merging signals - primary aborted: ${primary.aborted}, secondary aborted: ${secondary.aborted}`);
    
    // If either is already aborted, return an aborted signal
    if (primary.aborted || secondary.aborted) {
      log(`One signal already aborted, returning aborted signal`);
      const controller = new AbortController();
      controller.abort();
      return controller.signal;
    }
    
    // Create a combined controller
    const combinedController = new AbortController();
    let abortHandled = false;
    
    const onAbort = (source: string) => {
      if (!abortHandled && !combinedController.signal.aborted) {
        log(`Signal aborted from: ${source}`);
        abortHandled = true;
        combinedController.abort();
      }
    };

    primary.addEventListener("abort", () => onAbort('primary'), { once: true });
    secondary.addEventListener("abort", () => onAbort('secondary'), { once: true });
    
    return combinedController.signal;
  }

  private async parseResponse(response: Response): Promise<ApiResponse<DomainInspectionResponse>> {
    try {
      const json = await response.json();

      if (!this.isValidEnvelope(json)) {
        return {
          success: false,
          error: { 
            message: "Invalid response format from server", 
            code: "MALFORMED_RESPONSE" 
          },
        };
      }

      if (json.success !== true) {
        return {
          success: false,
          error: json.error ?? { 
            message: "Request failed without error details", 
            code: "UNKNOWN_ERROR" 
          },
        };
      }

      if (!this.isDomainInspectionResponse(json.data)) {
        return {
          success: false,
          error: { 
            message: "Response data does not match expected format", 
            code: "INVALID_DATA_FORMAT" 
          },
        };
      }

      return { success: true, data: json.data };
    } catch (error) {
      return {
        success: false,
        error: { 
          message: "Failed to parse server response", 
          code: "JSON_PARSE_ERROR" 
        },
      };
    }
  }

  private createErrorResponse(response: Response, errorText: string): ApiResponse<DomainInspectionResponse> {
    const message = errorText || this.getDefaultErrorMessage(response.status);
    const code = this.getErrorCode(response.status);

    return {
      success: false,
      error: { message, code },
    };
  }

  private createNetworkErrorResponse(error: unknown): ApiResponse<DomainInspectionResponse> {
    const message = error instanceof Error ? error.message : "Network error occurred";
    return {
      success: false,
      error: { message, code: "NETWORK_ERROR" },
    };
  }

  private getDefaultErrorMessage(status: number): string {
    switch (status) {
      case HTTP_STATUS.BAD_REQUEST:
        return "Bad request - please check your input";
      case HTTP_STATUS.UNAUTHORIZED:
        return "Unauthorized - authentication required";
      case HTTP_STATUS.FORBIDDEN:
        return "Forbidden - insufficient permissions";
      case HTTP_STATUS.NOT_FOUND:
        return "Endpoint not found";
      case HTTP_STATUS.TOO_MANY_REQUESTS:
        return "Too many requests - please try again later";
      case HTTP_STATUS.INTERNAL_SERVER_ERROR:
        return "Internal server error";
      case HTTP_STATUS.BAD_GATEWAY:
        return "Bad gateway";
      case HTTP_STATUS.SERVICE_UNAVAILABLE:
        return "Service temporarily unavailable";
      case HTTP_STATUS.GATEWAY_TIMEOUT:
        return "Gateway timeout";
      default:
        return `Request failed with status ${status}`;
    }
  }

  private getErrorCode(status: number): string {
    switch (status) {
      case HTTP_STATUS.BAD_REQUEST:
        return "BAD_REQUEST";
      case HTTP_STATUS.UNAUTHORIZED:
        return "UNAUTHORIZED";
      case HTTP_STATUS.FORBIDDEN:
        return "FORBIDDEN";
      case HTTP_STATUS.NOT_FOUND:
        return "NOT_FOUND";
      case HTTP_STATUS.TOO_MANY_REQUESTS:
        return "RATE_LIMITED";
      case HTTP_STATUS.INTERNAL_SERVER_ERROR:
        return "INTERNAL_ERROR";
      case HTTP_STATUS.BAD_GATEWAY:
        return "BAD_GATEWAY";
      case HTTP_STATUS.SERVICE_UNAVAILABLE:
        return "SERVICE_UNAVAILABLE";
      case HTTP_STATUS.GATEWAY_TIMEOUT:
        return "GATEWAY_TIMEOUT";
      default:
        return "HTTP_ERROR";
    }
  }

  private calculateRetryDelay(
    attempt: number, 
    config: RetryConfig, 
    response?: Response
  ): number {
    // Check for Retry-After header
    if (response?.headers.has('Retry-After')) {
      const retryAfter = response.headers.get('Retry-After');
      if (retryAfter) {
        const delay = parseInt(retryAfter, 10) * 1000; // Convert seconds to ms
        if (!isNaN(delay) && delay <= config.maxDelay) {
          return delay;
        }
      }
    }

    // Exponential backoff with jitter
    const exponentialDelay = config.baseDelay * Math.pow(2, attempt);
    const jitter = Math.random() * 0.1 * exponentialDelay; // ±10% jitter
    const delay = exponentialDelay + jitter;

    return Math.min(delay, config.maxDelay);
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async safeText(response: Response): Promise<string> {
    try {
      return await response.text();
    } catch {
      return "";
    }
  }

  /* --------------------------- Enhanced Type Guards --------------------------- */

  private isValidEnvelope(x: unknown): x is {
    success: boolean;
    data?: unknown;
    error?: ApiError;
  } {
    if (!x || typeof x !== "object") return false;
    
    const obj = x as Record<string, unknown>;
    
    if (typeof obj.success !== "boolean") return false;
    
    if (obj.error !== undefined && !this.isApiError(obj.error)) return false;
    
    return true;
  }

  private isApiError(x: unknown): x is ApiError {
    if (!x || typeof x !== "object") return false;
    
    const obj = x as Record<string, unknown>;
    
    return typeof obj.message === "string" && typeof obj.code === "string";
  }

  private isDomainInspectionResponse(x: unknown): x is DomainInspectionResponse {
    if (!x || typeof x !== "object") return false;
    
    const obj = x as Record<string, unknown>;

    // Required fields
    if (typeof obj.domain !== "string" || obj.domain.trim().length === 0) return false;
    if (!Array.isArray(obj.dns)) return false;
    if (!Array.isArray(obj.typosquattingVariants)) return false;
    if (typeof obj.timestamp !== "string") return false;

    // Validate timestamp format
    if (isNaN(Date.parse(obj.timestamp))) return false;

    // Optional whois field
    if (obj.whois !== null && obj.whois !== undefined && !this.isWhoisData(obj.whois)) {
      return false;
    }

    // Validate arrays
    if (!obj.dns.every(record => this.isDnsRecord(record))) return false;
    if (!obj.typosquattingVariants.every(variant => this.isVariantData(variant))) return false;

    return true;
  }

  private isWhoisData(v: unknown): boolean {
    if (!v || typeof v !== "object") return false;
    
    const obj = v as Record<string, unknown>;
    
    if (typeof obj.domain !== "string") return false;
    
    // Optional string fields
    const optionalStringFields = [
      'registrar', 'registrant', 'registrationDate', 
      'expirationDate', 'status'
    ];
    
    for (const field of optionalStringFields) {
      const value = obj[field];
      if (value !== undefined && typeof value !== "string") return false;
    }
    
    // nameServers is optional array of strings
    if (obj.nameServers !== undefined) {
      if (!Array.isArray(obj.nameServers)) return false;
      if (!obj.nameServers.every(ns => typeof ns === "string")) return false;
    }
    
    return true;
  }

  private isDnsRecord(v: unknown): boolean {
    if (!v || typeof v !== "object") return false;
    
    const obj = v as Record<string, unknown>;
    
    if (typeof obj.recordType !== "string" || obj.recordType.trim().length === 0) return false;
    if (typeof obj.value !== "string" || obj.value.trim().length === 0) return false;
    
    // TTL is optional but must be a finite number if present
    if (obj.ttl !== undefined && (!Number.isFinite(obj.ttl) || obj.ttl < 0)) return false;
    
    return true;
  }

  private isVariantData(v: unknown): boolean {
    if (!v || typeof v !== "object") return false;
    
    const obj = v as Record<string, unknown>;
    
    if (typeof obj.variant !== "string" || obj.variant.trim().length === 0) return false;
    if (typeof obj.type !== "string" || obj.type.trim().length === 0) return false;
    if (typeof obj.riskLevel !== "string" || obj.riskLevel.trim().length === 0) return false;
    if (typeof obj.registered !== "boolean") return false;
    
    return true;
  }
}

// Create and export singleton instance
export const apiClient = new ApiClient();

// Export factory function for custom configurations
export const createApiClient = (
  baseUrl?: string, 
  retryConfig?: Partial<RetryConfig>
): ApiClient => {
  return new ApiClient(baseUrl, retryConfig);
};

// Export types and constants for external use
export { DEFAULT_TIMEOUT_MS, HTTP_STATUS, type RequestOptions, type RetryConfig };