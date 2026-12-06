export declare const PATTERNS: string[]
export declare function nameParts(full: string): { first: string; last: string }
export declare function applyPattern(pattern: string, full: string, domain: string): string | null
export declare function detectPattern(address: string, full: string): string | null
