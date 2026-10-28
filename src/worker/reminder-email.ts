import type { ReminderJob } from "./types.ts";

export interface PreparedEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

export function buildReminderEmail(job: ReminderJob, baseUrl: string): PreparedEmail {
  const [y, m, d] = job.occurrenceDate.split("-");
  const formattedDate = `${d}/${m}/${y}`;
  const userName = escapeHtml(job.userName);
  const eventTitle = escapeHtml(job.eventTitle);
  const subject = `[Memoha] Lời nhắc: ${job.eventTitle} còn ${job.offsetDays} ngày`;

  const eventsUrl = `${baseUrl.replace(/\/$/, "")}/events`;
  const settingsUrl = `${baseUrl.replace(/\/$/, "")}/events`;

  const html = `
    <div style="font-family: sans-serif; color: #2C3531; max-width: 600px; margin: 0 auto; padding: 20px; line-height: 1.6;">
      <h2 style="color: #3A4F40; margin-top: 0;">Lời nhắc từ Memoha</h2>
      <p>Chào bạn <strong>${userName}</strong>,</p>
      <p>Dịp quan trọng <strong>${eventTitle}</strong> sẽ diễn ra vào ngày <strong>${formattedDate}</strong> (còn <strong>${job.offsetDays} ngày</strong> nữa).</p>
      <p style="margin: 25px 0;">
        <a href="${eventsUrl}" style="background-color: #3A4F40; color: #FAF8F5; padding: 10px 20px; text-decoration: none; border-radius: 4px; font-weight: 500;">
          Xem chi tiết sự kiện trên Memoha
        </a>
      </p>
      <hr style="border: none; border-top: 1px solid #EBF2ED; margin: 30px 0 15px;" />
      <p style="font-size: 12px; color: #6B726E;">
        Bạn nhận được email này vì đã bật tính năng thông báo dịp quan trọng trong tài khoản Memoha.
        Bạn có thể quản lý hoặc tắt thông báo bất cứ lúc nào tại <a href="${settingsUrl}" style="color: #3A4F40;">Cài đặt sự kiện</a>.
      </p>
    </div>
  `.trim();

  const text = `Chào bạn ${job.userName},\n\nDịp quan trọng "${job.eventTitle}" sẽ diễn ra vào ngày ${formattedDate} (còn ${job.offsetDays} ngày nữa).\n\nXem chi tiết tại: ${eventsUrl}\n\nQuản lý thông báo tại: ${settingsUrl}`;

  return {
    to: job.userEmail,
    subject,
    html,
    text,
  };
}
