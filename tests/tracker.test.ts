import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getTrackerSummary,
  needsFollowUp,
  trackerToCsv,
  type TrackerRow,
} from "../src/lib/tracker";

const now = new Date("2026-12-06T12:00:00.000Z");

function makeRow(overrides: Partial<TrackerRow> = {}): TrackerRow {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    profile_id: null,
    startup_id: "00000000-0000-4000-8000-000000000002",
    subject: null,
    body: null,
    status: "new",
    sent_at: null,
    updated_at: null,
    score: null,
    reasons: null,
    notes: null,
    startup: {
      company: "Example",
      name: "Example",
      email: "founder@example.com",
      role: "Founder",
    },
    ...overrides,
  };
}

test("summarizes sent, replied, and reply rate without counting test sends", () => {
  const summary = getTrackerSummary([
    makeRow({ status: "drafted" }),
    makeRow({ status: "sent" }),
    makeRow({ status: "followed_up" }),
    makeRow({ status: "replied" }),
    makeRow({ status: "test_sent" }),
  ]);

  assert.deepEqual(summary, {
    total: 5,
    drafted: 1,
    sent: 3,
    replied: 1,
    replyRate: 33,
  });
});

test("flags only sent rows older than five days for follow-up", () => {
  assert.equal(
    needsFollowUp("sent", "2026-11-30T11:59:59.000Z", now),
    true,
  );
  assert.equal(
    needsFollowUp("sent", "2026-12-01T12:00:00.000Z", now),
    false,
  );
  assert.equal(
    needsFollowUp("followed_up", "2026-11-01T00:00:00.000Z", now),
    false,
  );
});

test("CSV escapes fields and prevents spreadsheet formula execution", () => {
  const csv = trackerToCsv([
    makeRow({
      notes: '=HYPERLINK("https://example.com","click")',
      startup: {
        company: "Example, Inc.",
        name: "Example",
        email: "founder@example.com",
        role: "Founder",
      },
    }),
  ]);

  assert.match(csv, /"Example, Inc\."/);
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.com"",""click""\)"/);
});
