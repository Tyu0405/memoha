import type { ReminderJob } from "./types.ts";
import { buildReminderTemplate } from "../server/auth/email-templates.ts";

export interface PreparedEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function buildReminderEmail(job: ReminderJob, baseUrl: string): PreparedEmail {
  const [y, m, d] = job.occurrenceDate.split("-");
  const formattedDate = `${d}/${m}/${y}`;
  const eventsUrl = `${baseUrl.replace(/\/$/, "")}/events`;
  const settingsUrl = `${baseUrl.replace(/\/$/, "")}/events`;

  const template = buildReminderTemplate({
    userName: job.userName,
    eventTitle: job.eventTitle,
    occurrenceDate: formattedDate,
    offsetDays: job.offsetDays,
    eventsUrl,
    settingsUrl,
  });

  return {
    to: job.userEmail,
    subject: template.subject,
    html: template.html,
    text: template.text,
  };
}
