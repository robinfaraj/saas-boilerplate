import { Resend } from "resend";
import { env } from "@/env";
import { sendViaSequenzy } from "@/lib/sequenzy";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
const AUDIENCE_ID = env.RESEND_AUDIENCE_ID;

function shouldUseSequenzy(): boolean {
  if (env.EMAIL_PROVIDER === "sequenzy") return true;
  if (env.EMAIL_PROVIDER === "resend") return false;
  return Boolean(env.SEQUENZY_API_KEY && !env.RESEND_API_KEY);
}

export type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export type NewsletterContact = {
  email: string;
  firstName?: string;
  lastName?: string;
  data?: Record<string, unknown>;
};

export type SendEmailResult = {
  success: boolean;
  data?: unknown;
  error?: unknown;
};

export async function sendEmail(
  params: SendEmailParams,
): Promise<SendEmailResult> {
  if (shouldUseSequenzy()) {
    if (!env.SEQUENZY_API_KEY) {
      console.warn("Email service not configured: Missing SEQUENZY_API_KEY");
      return { success: false, error: "Email service not configured" };
    }
    try {
      const data = await sendViaSequenzy(
        {
          from:
            env.SEQUENZY_FROM ?? "SaaS Boilerplate <newsletter@yourdomain.com>",
          to: params.to,
          subject: params.subject,
          html: params.html,
        },
        {
          apiKey: env.SEQUENZY_API_KEY,
          apiUrl: env.SEQUENZY_API_URL,
        },
      );
      return { success: true, data };
    } catch (error) {
      console.error("Failed to send email:", error);
      return { success: false, error };
    }
  }

  if (!resend) {
    console.warn('Email service not configured: Missing RESEND_API_KEY');
    return { success: false, error: 'Email service not configured' };
  }

  const { to, subject, html, text } = params;

  try {
    const data = await resend.emails.send({
      from: "SaaS Boilerplate <newsletter@yourdomain.com>",
      to,
      subject,
      html,
      text: text ?? html.replace(/<[^>]*>/g, ""),
    });

    return { success: true, data };
  } catch (error) {
    console.error("Failed to send email:", error);
    return { success: false, error };
  }
}

export async function addContactToNewsletter(
  contact: NewsletterContact,
): Promise<SendEmailResult> {
  if (!resend) {
    console.warn('Email service not configured: Missing RESEND_API_KEY');
    return { success: false, error: 'Email service not configured' };
  }

  if (!AUDIENCE_ID) {
    console.warn('Newsletter service not configured: Missing RESEND_AUDIENCE_ID');
    return { success: false, error: 'Newsletter service not configured' };
  }

  try {
    const data = await resend.contacts.create({
      email: contact.email,
      firstName: contact.firstName,
      lastName: contact.lastName,
      unsubscribed: false,
      audienceId: AUDIENCE_ID,
      ...(contact.data ?? {}),
    });

    return { success: true, data };
  } catch (error) {
    console.error("Failed to add contact:", error);
    return { success: false, error };
  }
}
