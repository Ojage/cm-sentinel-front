// src/lib/types.ts

/** ---- Request ---- */
export interface DomainInspectionRequest {
  domain: string;
}

/** ---- WHOIS (nullable in API) ----
 * Provider fields can be missing, so keep most optional.
 */
export interface WhoisResult {
  domain: string;
  registrar?: string;
  registrant?: string;
  registrationDate?: string; // ISO
  expirationDate?: string;   // ISO
  status?: string | string[]; // Some providers return CSV or array
  nameServers?: string[];
}

/** ---- DNS ---- */
export type DnsRecordType = 'A' | 'AAAA' | 'NS' | 'MX' | 'TXT' | 'CNAME';

export interface DNSResult {
  recordType: DnsRecordType;
  value: string;
  ttl: number;
}

/** ---- Typosquatting ---- */
export type VariantType = 'homograph' | 'typo' | 'subdomain' | 'tld-swap';
export type RiskLevel = 'low' | 'medium' | 'high';

export interface TyposquattingVariant {
  variant: string;
  type: VariantType;
  riskLevel: RiskLevel;
  registered: boolean;
  registrar?: string; // present when you did an additional WHOIS on the variant
}

/** ---- Response (matches your example) ---- */
export interface DomainInspectionResponse {
  domain: string;
  whois: WhoisResult | null;    // example had `null`
  dns: DNSResult[];
  typosquattingVariants: TyposquattingVariant[];
  timestamp: string;            // ISO
  elapsedMs?: number;           // example included this; keep optional for compatibility
}

/** ---- API Envelope ---- */
export interface ApiError {
  message: string;
  code?: string;
  details?: string;
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
