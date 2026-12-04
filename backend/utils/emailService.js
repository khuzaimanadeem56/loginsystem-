import nodemailer from "nodemailer";

/**
 * Checks whether an email provider (Resend API or SMTP) is configured via env variables.
 * Never hardcodes credentials.
 */
export const isEmailConfigured = () => {
  const hasResend = Boolean((process.env.RESEND_API_KEY || "").trim());
  const hasSmtp = Boolean(
    (process.env.SMTP_HOST || "").trim() &&
      (process.env.SMTP_USER || "").trim() &&
      (process.env.SMTP_PASS || "").trim()
  );
  return hasResend || hasSmtp;
};

export const getConfiguredEmailProvider = () => {
  if ((process.env.RESEND_API_KEY || "").trim()) return "resend";
  if (
    (process.env.SMTP_HOST || "").trim() &&
    (process.env.SMTP_USER || "").trim() &&
    (process.env.SMTP_PASS || "").trim()
  ) {
    return "smtp";
  }
  return null;
};

/**
 * Sends a password reset email using Resend API or SMTP (Nodemailer).
 */
export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const provider = getConfiguredEmailProvider();
  if (!provider) {
    return {
      sent: false,
      configured: false,
      error:
        "Email service is not configured on the server. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS in environment variables.",
    };
  }

  const fromEmail =
    (process.env.EMAIL_FROM || "").trim() ||
    (process.env.SMTP_USER || "").trim() ||
    "Khuzi Xcessories <onboarding@resend.dev>";

  const subject = "Reset Your Password — Khuzi Xcessories";
  const safeName = name || "Valued Customer";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #0F111A; color: #e2e8f0; padding: 32px; border-radius: 16px; border: 1px solid #1e293b;">
      <h2 style="color: #06b6d4; margin: 0 0 12px 0; letter-spacing: 1px;">KHUZI XCESSORIES</h2>
      <p style="font-size: 15px; line-height: 1.6;">Hello ${safeName},</p>
      <p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">
        We received a request to reset the password for your account. Click the button below to choose a new password. This link will expire in <strong>30 minutes</strong>.
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${resetUrl}" style="display: inline-block; background: #0891b2; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 28px; border-radius: 10px; font-size: 14px;">
          Reset Password
        </a>
      </div>
      <p style="font-size: 12px; color: #64748b; word-break: break-all;">
        If the button does not work, copy and paste this link into your browser:<br />
        <a href="${resetUrl}" style="color: #22d3ee;">${resetUrl}</a>
      </p>
      <hr style="border: none; border-top: 1px solid #1e293b; margin: 24px 0;" />
      <p style="font-size: 11px; color: #64748b; margin: 0;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;
  const text = `Hello ${safeName},\n\nReset your Khuzi Xcessories password using this link (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, please ignore this email.`;

  if (provider === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject,
        html,
        text,
      }),
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body?.message || body?.error || "Resend email delivery failed.");
    }
    return { sent: true, configured: true, id: body?.id };
  }

  // SMTP via Nodemailer
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.trim(),
    },
  });

  const info = await transporter.sendMail({
    from: fromEmail,
    to,
    subject,
    text,
    html,
  });

  return { sent: true, configured: true, id: info?.messageId };
};
