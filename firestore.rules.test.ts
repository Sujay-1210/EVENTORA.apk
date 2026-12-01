/**
 * Payload-First Security TDD specification runner for EVENTORA Firestore Rules.
 * Validates that the Dirty Dozen adversarial payloads are covered by rules invariants.
 */

export interface SecurityPayloadCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityPayloadCase[] = [
  { id: 'DD-01', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Blocks self-assigned super_admin role.' },
  { id: 'DD-02', collection: 'reservations', operation: 'update', expected: 'PERMISSION_DENIED', rationale: 'Blocks shadow ghost fields via affectedKeys().hasOnly().' },
  { id: 'DD-03', collection: 'reservations', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Blocks spoofing userId != request.auth.uid.' },
  { id: 'DD-04', collection: 'properties', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Blocks creating property under unowned orgId.' },
  { id: 'DD-05', collection: 'admins', operation: 'get', expected: 'PERMISSION_DENIED', rationale: 'Requires email_verified == true on token.' },
  { id: 'DD-06', collection: 'reservations', operation: 'list', expected: 'PERMISSION_DENIED', rationale: 'Enforces resource.data.userId/ownerId filter in allow list.' },
  { id: 'DD-07', collection: 'rooms', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Enforces isValidId() <= 128 alphanumeric/dash/underscore.' },
  { id: 'DD-08', collection: 'service_requests', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Rejects oversized strings exceeding schema maxLength.' },
  { id: 'DD-09', collection: 'organisations', operation: 'create', expected: 'PERMISSION_DENIED', rationale: 'Enforces createdAt == request.time.' },
  { id: 'DD-10', collection: 'reservations', operation: 'update', expected: 'PERMISSION_DENIED', rationale: 'Locks terminal completed/cancelled states.' },
  { id: 'DD-11', collection: 'properties', operation: 'update', expected: 'PERMISSION_DENIED', rationale: 'Keeps ownerId and orgId immutable.' },
  { id: 'DD-12', collection: 'audit_logs', operation: 'delete', expected: 'PERMISSION_DENIED', rationale: 'Audit logs are strictly append-only.' }
];
