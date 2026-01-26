/**
 * Persistent Idempotency Store with file backup
 * Maintains idempotency keys in memory with periodic file persistence
 */

import fs from 'fs';
import path from 'path';

interface IdempotencyEntry {
  idempotencyKey: string;
  requestHash: string;
  response?: {
    status: number;
    body: any;
  };
  inProgress: boolean;
  createdAt: number;
  expiresAt: number;
}

export class PersistentIdempotencyStore {
  private static instance: PersistentIdempotencyStore;
  private entries: Map<string, IdempotencyEntry> = new Map();
  private filePath: string;
  private cleanupInterval: NodeJS.Timeout;
  private persistInterval: NodeJS.Timeout;
  private lastCleanup: number = Date.now();
  private isDirty: boolean = false;

  private constructor() {
    // Set up file path for persistence
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.filePath = path.join(dataDir, 'idempotency-store.json');

    // Load existing data if available
    this.loadFromFile();

    // Set up periodic cleanup (every 5 minutes)
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);

    // Set up periodic persistence (every 30 seconds if dirty)
    this.persistInterval = setInterval(() => {
      if (this.isDirty) {
        this.persistToFile();
      }
    }, 30 * 1000);

    // Ensure persistence on process exit
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());
    process.on('exit', () => this.persistToFile());
  }

  static getInstance(): PersistentIdempotencyStore {
    if (!PersistentIdempotencyStore.instance) {
      PersistentIdempotencyStore.instance = new PersistentIdempotencyStore();
    }
    return PersistentIdempotencyStore.instance;
  }

  /**
   * Get an idempotency entry
   */
  get(key: string): IdempotencyEntry | undefined {
    const entry = this.entries.get(key);

    // Check if entry has expired
    if (entry && entry.expiresAt < Date.now()) {
      this.entries.delete(key);
      this.isDirty = true;
      return undefined;
    }

    return entry;
  }

  /**
   * Set an idempotency entry
   */
  set(key: string, entry: IdempotencyEntry): void {
    this.entries.set(key, entry);
    this.isDirty = true;
  }

  /**
   * Update an existing entry
   */
  update(key: string, updates: Partial<IdempotencyEntry>): void {
    const entry = this.entries.get(key);
    if (entry) {
      Object.assign(entry, updates);
      this.isDirty = true;
    }
  }

  /**
   * Delete an entry
   */
  delete(key: string): void {
    if (this.entries.delete(key)) {
      this.isDirty = true;
    }
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let deletedCount = 0;

    for (const [key, entry] of this.entries.entries()) {
      if (entry.expiresAt < now) {
        this.entries.delete(key);
        deletedCount++;
      }
    }

    if (deletedCount > 0) {
      this.isDirty = true;
      console.log(`Cleaned up ${deletedCount} expired idempotency entries`);
    }

    this.lastCleanup = now;
  }

  /**
   * Load data from file
   */
  private loadFromFile(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(data);

        // Convert array back to Map
        this.entries = new Map(parsed.entries || []);
        this.lastCleanup = parsed.lastCleanup || Date.now();

        // Clean up expired entries immediately
        this.cleanup();

        console.log(`Loaded ${this.entries.size} idempotency entries from file`);
      }
    } catch (error) {
      console.error('Failed to load idempotency store from file:', error);
      // Start fresh if file is corrupted
      this.entries = new Map();
    }
  }

  /**
   * Persist data to file
   */
  private persistToFile(): void {
    try {
      const data = {
        entries: Array.from(this.entries.entries()),
        lastCleanup: this.lastCleanup,
        timestamp: new Date().toISOString()
      };

      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2));
      this.isDirty = false;

      if (process.env.NODE_ENV !== 'test') {
        console.log(`Persisted ${this.entries.size} idempotency entries to file`);
      }
    } catch (error) {
      console.error('Failed to persist idempotency store to file:', error);
    }
  }

  /**
   * Graceful shutdown
   */
  private shutdown(): void {
    clearInterval(this.cleanupInterval);
    clearInterval(this.persistInterval);
    this.persistToFile();
    console.log('Idempotency store shut down gracefully');
  }

  /**
   * Clear all entries (useful for testing)
   */
  clear(): void {
    this.entries.clear();
    this.isDirty = true;
    this.persistToFile();
  }

  /**
   * Get statistics
   */
  getStats(): { totalEntries: number; inProgress: number; cached: number } {
    let inProgress = 0;
    let cached = 0;

    for (const entry of this.entries.values()) {
      if (entry.inProgress) {
        inProgress++;
      } else if (entry.response) {
        cached++;
      }
    }

    return {
      totalEntries: this.entries.size,
      inProgress,
      cached
    };
  }
}

// Export singleton instance
export const persistentIdempotencyStore = PersistentIdempotencyStore.getInstance();