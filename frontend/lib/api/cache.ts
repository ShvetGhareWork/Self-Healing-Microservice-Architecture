/**
 * Client-Side In-Memory Cache & Draft Storage for Clinical Workstation
 * Prevents redundant fetches and page flickering when navigating between patient workspace tabs.
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // in milliseconds
}

class ClinicalCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private defaultTTL = 5 * 60 * 1000; // 5 minutes default TTL

  /**
   * Get a cached item if not expired.
   */
  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;

    const isExpired = Date.now() - entry.timestamp > entry.ttl;
    if (isExpired) {
      this.cache.delete(key);
      return undefined;
    }

    return entry.data as T;
  }

  /**
   * Set an item in cache with a custom or default TTL.
   */
  set<T>(key: string, data: T, ttlMs?: number): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttlMs ?? this.defaultTTL,
    });
  }

  /**
   * Invalidate entries matching a prefix or regex pattern.
   */
  invalidate(pattern: string | RegExp): void {
    if (typeof pattern === "string") {
      for (const key of Array.from(this.cache.keys())) {
        if (key.startsWith(pattern) || key.includes(pattern)) {
          this.cache.delete(key);
        }
      }
    } else {
      for (const key of Array.from(this.cache.keys())) {
        if (pattern.test(key)) {
          this.cache.delete(key);
        }
      }
    }
  }

  /**
   * Invalidate all cached data for a specific patient.
   */
  invalidatePatient(patientId: string | number): void {
    const pStr = String(patientId);
    this.invalidate(`patient:${pStr}`);
    this.invalidate(`encounters:${pStr}`);
    this.invalidate(`vitals:${pStr}`);
  }

  /**
   * Invalidate timeline/flags for an encounter.
   */
  invalidateEncounter(encounterId: string): void {
    this.invalidate(`timeline:${encounterId}`);
    this.invalidate(`flags:${encounterId}`);
  }

  /**
   * Clear the entire cache.
   */
  clear(): void {
    this.cache.clear();
  }
}

export const clinicalCache = new ClinicalCache();

export const cacheKeys = {
  patient: (id: string | number) => `patient:${id}`,
  encounters: (patientId: string | number) => `encounters:${patientId}`,
  timeline: (encounterId: string) => `timeline:${encounterId}`,
  flags: (encounterId: string) => `flags:${encounterId}`,
  vitalsTimeline: (encounterId: string) => `vitals:${encounterId}`,
  admissions: (patientId: string | number) => `admissions:${patientId}`,
};

// Draft Storage in SessionStorage
export const draftStorage = {
  saveDraft<T>(key: string, data: T): void {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(`clinical_draft:${key}`, JSON.stringify(data));
    } catch {
      // quota or private browsing fallback
    }
  },

  getDraft<T>(key: string): T | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(`clinical_draft:${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  clearDraft(key: string): void {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.removeItem(`clinical_draft:${key}`);
    } catch {
      // ignore
    }
  },
};
