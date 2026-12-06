import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isUuid } from "@/lib/profile-id";
import { getAuthenticatedContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const testRecipient = process.env.TEST_RECIPIENT?.trim();
  if (!testRecipient) {
    return NextResponse.json(
      { error: "TEST_RECIPIENT must be set to send a test email." },
      { status: 500 },
    );
  }
  if (!/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(testRecipient)) {
    return NextResponse.json(
      { error: "TEST_RECIPIENT must contain exactly one email address." },
      { status: 500 },
    );
  }

  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT);
  const smtpUser = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65_535 ||
    !smtpUser ||
    !pass
  ) {
    return NextResponse.json(
      { error: "SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS are required." },
      { status: 500 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }
  if (
    !isRecord(payload) ||
    typeof payload.outreachId !== "string" ||
    !isUuid(payload.outreachId) ||
    typeof payload.subject !== "string" ||
    !payload.subject.trim() ||
    payload.subject.length > 200 ||
    payload.subject.includes("\r") ||
    payload.subject.includes("\n") ||
    typeof payload.body !== "string" ||
    !payload.body.trim() ||
    payload.body.length > 30_000
  ) {
    return NextResponse.json(
      { error: "A valid outreach ID, subject, and message body are required." },
      { status: 400 },
    );
  }

  const auth = await getAuthenticatedContext();
  if (!auth.context) return auth.response;
  const { supabase, user } = auth.context;

  const { data: outreach, error: outreachError } = await supabase
    .from("outreach")
    .select("id,startup_id")
    .eq("id", payload.outreachId)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (outreachError) {
    console.error("Could not load outreach before test send", outreachError);
    return NextResponse.json(
      { error: "Could not load the outreach record." },
      { status: 500 },
    );
  }
  if (!outreach?.startup_id) {
    return NextResponse.json(
      { error: "Outreach record not found." },
      { status: 404 },
    );
  }

  const { data: startup, error: startupError } = await supabase
    .from("startups")
    .select("email")
    .eq("id", outreach.startup_id)
    .maybeSingle();
  if (startupError) {
    console.error("Could not load startup before test send", startupError);
    return NextResponse.json(
      { error: "Could not verify the startup contact." },
      { status: 500 },
    );
  }
  if (
    startup?.email?.trim().toLowerCase() === testRecipient.toLowerCase()
  ) {
    return NextResponse.json(
      { error: "TEST_RECIPIENT must not match the startup contact email." },
      { status: 400 },
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass },
  });

  try {
    await transporter.sendMail({
      from: smtpUser,
      to: testRecipient,
      subject: `[TEST] ${payload.subject.trim()}`,
      text: payload.body,
    });
  } catch (error) {
    console.error("Could not send test email to TEST_RECIPIENT", error);
    return NextResponse.json(
      { error: "Could not send the test email. Check SMTP configuration." },
      { status: 502 },
    );
  } finally {
    transporter.close();
  }

  const sentAt = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("outreach")
    .update({
      subject: payload.subject.trim(),
      body: payload.body,
      status: "test_sent",
      sent_at: sentAt,
      updated_at: sentAt,
    })
    .eq("id", outreach.id)
    .eq("profile_id", user.id);
  if (updateError) {
    console.error("Test email sent but outreach update failed", updateError);
    return NextResponse.json(
      { error: "Test email was sent, but its outreach record could not be updated." },
      { status: 500 },
    );
  }

  return NextResponse.json({ status: "test_sent", sent_at: sentAt });
}
