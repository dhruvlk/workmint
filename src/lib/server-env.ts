import "server-only";

/** Server-only secrets.  Never import this file from a client component. */
export const serverEnv = {
  /** Must equal `select value from internal.config where key = 'server_secret'`. */
  serverSecret: process.env.WORKMINT_SERVER_SECRET ?? "",
  /** Salt for daily-rotating visitor hashes (any long random string). */
  hashSalt: process.env.ANALYTICS_HASH_SALT ?? process.env.WORKMINT_SERVER_SECRET ?? "workmint-dev-salt",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  /** Optional: enables inviting users from the admin panel. */
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL ?? "",
  /** Optional: inbox for contact-form messages. Defaults to Admin → Settings → General → Contact email. */
  contactFormTo: process.env.CONTACT_FORM_TO_EMAIL ?? "",
  /** Resend REST base URL. Only override to point tests at a local mock. */
  resendApiUrl: (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/$/, ""),
};

export const isEmailConfigured = () => Boolean(serverEnv.resendApiKey && serverEnv.emailFrom);
