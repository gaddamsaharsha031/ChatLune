import nodemailer from "nodemailer";

function transporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export function emailConfigured(): boolean {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function codeEmailHtml(code: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f2fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e8e4f5;">
    <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9,#4c1d95);padding:32px 32px 28px;text-align:center;">
      <div style="display:inline-block;width:56px;height:56px;border-radius:16px;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.3);line-height:56px;font-size:24px;font-weight:800;color:#ffffff;">CL</div>
      <h1 style="margin:14px 0 0;color:#ffffff;font-size:22px;font-weight:700;">ChatLume</h1>
      <p style="margin:4px 0 0;color:#ddd6fe;font-size:13px;">Your AI assistant</p>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 8px;color:#1e1b2e;font-size:18px;">Your sign-in code</h2>
      <p style="margin:0 0 24px;color:#6b6480;font-size:14px;line-height:1.5;">Enter this code in ChatLume to continue. It expires in 10 minutes.</p>
      <div style="text-align:center;margin:0 0 24px;">
        <span style="display:inline-block;font-size:32px;font-weight:800;letter-spacing:8px;color:#6d28d9;background:#f3efff;border:2px dashed #c4b5fd;border-radius:12px;padding:14px 28px;">${code}</span>
      </div>
      <p style="margin:0;color:#9a93ad;font-size:12px;line-height:1.5;">If you didn't request this code, you can safely ignore this email. Never share this code with anyone.</p>
    </div>
    <div style="padding:16px 32px;background:#faf9fd;border-top:1px solid #eeeaf8;text-align:center;">
      <p style="margin:0;color:#9a93ad;font-size:11px;">© ${new Date().getFullYear()} ChatLume · Powered by Google Gemini</p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Sends a 6-digit sign-in code. Returns true if sent via SMTP.
 * In development without SMTP configured, logs the code to the server console
 * and returns false (caller may surface it for local testing only).
 */
export async function sendSignInCode(to: string, code: string): Promise<boolean> {
  const t = transporter();
  if (!t) {
    console.log(`[ChatLume] SMTP not configured — sign-in code for ${to}: ${code}`);
    return false;
  }
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER || "ChatLume <noreply@chatlume.app>";
  await t.sendMail({
    from,
    to,
    subject: `${code} is your ChatLume sign-in code`,
    html: codeEmailHtml(code),
    text: `Your ChatLume sign-in code is ${code}. It expires in 10 minutes.`,
  });
  return true;
}
