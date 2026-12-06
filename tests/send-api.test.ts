import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/send/route";

test("refuses to send when TEST_RECIPIENT is unset", async () => {
  const original = process.env.TEST_RECIPIENT;
  delete process.env.TEST_RECIPIENT;

  try {
    const response = await POST(
      new Request("http://localhost/api/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          outreachId: "00000000-0000-4000-8000-000000000001",
          subject: "Test",
          body: "Test message",
          recipient: "founder@example.com",
        }),
      }),
    );
    const result = await response.json();

    assert.equal(response.status, 500);
    assert.equal(
      result.error,
      "TEST_RECIPIENT must be set to send a test email.",
    );
  } finally {
    if (original === undefined) {
      delete process.env.TEST_RECIPIENT;
    } else {
      process.env.TEST_RECIPIENT = original;
    }
  }
});
