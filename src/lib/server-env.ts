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
};

export const isEmailConfigured = () => Boolean(serverEnv.resendApiKey && serverEnv.emailFrom);
