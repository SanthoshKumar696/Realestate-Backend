import nodemailer from "nodemailer";
import { env } from "../config/env";
import { HttpError } from "../utils/http-error";

const transporter = env.SMTP
  ? nodemailer.createTransport({
      host: env.SMTP.host,
      port: env.SMTP.port,
      secure: env.SMTP.secure,
      auth: env.SMTP.auth,
    })
  : null;

export const emailService = {
  assertConfigured(): void {
    if (!env.SMTP || !transporter) {
      throw new HttpError(
        503,
        "Password recovery is unavailable because SMTP is not configured"
      );
    }
  },

  async sendPasswordReset(email: string, token: string): Promise<void> {
    this.assertConfigured();
    if (!env.SMTP || !transporter) {
      throw new HttpError(503, "Password recovery is unavailable");
    }

    const resetUrl = new URL("/reset-password", env.CLIENT_URL);
    resetUrl.searchParams.set("token", token);
    const link = resetUrl.toString();

    await transporter.sendMail({
      from: env.SMTP.from,
      to: email,
      subject: "Reset your Real Estate Marketplace password",
      text: `Use this link to reset your password. The link expires in one hour: ${link}`,
      html: `<p>Use this link to reset your password. The link expires in one hour:</p><p><a href="${link}">Reset password</a></p>`,
    });
  },
};
