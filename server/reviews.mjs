import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export class ReviewStore {
  constructor(path = '.data/reviews.sqlite') {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT NOT NULL UNIQUE,
        request_fingerprint TEXT NOT NULL,
        snapshot_id TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        proposal_cents INTEGER NOT NULL,
        decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject')),
        rationale TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
      CREATE TRIGGER IF NOT EXISTS reviews_no_update BEFORE UPDATE ON reviews
        BEGIN SELECT RAISE(ABORT, 'reviews are immutable'); END;
      CREATE TRIGGER IF NOT EXISTS reviews_no_delete BEFORE DELETE ON reviews
        BEGIN SELECT RAISE(ABORT, 'reviews are immutable'); END;
    `);
  }

  save({ snapshot, decision, rationale, idempotencyKey, requestFingerprint }, { now = () => new Date(), newId = randomUUID } = {}) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db.prepare('SELECT * FROM reviews WHERE idempotency_key = ?').get(idempotencyKey);
      if (existing) {
        if (existing.request_fingerprint !== requestFingerprint) throw new ReviewConflictError('This retry key was already used for a different review.');
        this.db.exec('COMMIT');
        return { review: fromRow(existing), replayed: true };
      }
      const id = newId();
      const recordedAt = now().toISOString();
      this.db.prepare(`INSERT INTO reviews
        (id, idempotency_key, request_fingerprint, snapshot_id, snapshot_json, proposal_cents, decision, rationale, recorded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, idempotencyKey, requestFingerprint, snapshot.snapshotId, JSON.stringify(snapshot), snapshot.proposedUnitAmountCents, decision, rationale, recordedAt);
      const review = this.getById(id);
      this.db.exec('COMMIT');
      return { review, replayed: false };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getById(id) { return fromRow(this.db.prepare('SELECT * FROM reviews WHERE id = ?').get(id)); }
  getByIdempotencyKey(key) {
    const row = this.db.prepare('SELECT * FROM reviews WHERE idempotency_key = ?').get(key);
    return row ? { review: fromRow(row), requestFingerprint: row.request_fingerprint } : null;
  }
  getLatest() { return fromRow(this.db.prepare('SELECT * FROM reviews ORDER BY rowid DESC LIMIT 1').get()); }
  close() { this.db.close(); }
}

export class ReviewConflictError extends Error {
  constructor(message) { super(message); this.code = 'IDEMPOTENCY_CONFLICT'; }
}

function fromRow(row) {
  if (!row) return null;
  return {
    id: row.id, snapshotId: row.snapshot_id, snapshot: JSON.parse(row.snapshot_json),
    proposedUnitAmountCents: row.proposal_cents, decision: row.decision,
    rationale: row.rationale, recordedAt: row.recorded_at,
  };
}
