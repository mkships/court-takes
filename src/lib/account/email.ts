import "server-only";

export async function sendSignInEmail(to: string, url: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY and EMAIL_FROM are not set.");
    console.log(`Sign-in link for ${to}: ${url}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to,
      subject: "Your CourtTakes sign-in link",
      text: `Open this link to sign in to CourtTakes:\n\n${url}\n\nIt works once, for the next 15 minutes. If you didn't ask for it, ignore this email.`,
    }),
  });
  if (!response.ok) throw new Error(`The sign-in email was not sent: ${response.status}`);
}
