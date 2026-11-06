/**
 * src/server/auth/email-templates.ts
 * Module render HTML & Plain Text email chuẩn Master Layout Memoha (Warm-Minimalist & Editorial)
 * Đặc tả thiết kế: UIUX-EMAIL-TEMPLATES-v1.0
 */

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] || char);
}

export interface VerifyEmailParams {
  userName?: string | null;
  actionUrl: string;
  expireMinutes?: number;
  userEmail: string;
}

export interface ResetPasswordEmailParams {
  userName?: string | null;
  actionUrl: string;
  expireMinutes?: number;
  userEmail: string;
}

export interface PasswordChangedEmailParams {
  userName?: string | null;
  userEmail: string;
  resetPasswordUrl: string;
  changeTime?: string;
}

export interface ReminderEmailParams {
  userName: string;
  eventTitle: string;
  occurrenceDate: string; // DD/MM/YYYY
  offsetDays: number;
  eventsUrl: string;
  settingsUrl: string;
}

/**
 * 1. Template: Xác minh địa chỉ email của bạn
 */
export function buildVerifyEmail(params: VerifyEmailParams): { subject: string; html: string; text: string } {
  const userName = escapeHtml(params.userName?.trim() || "bạn");
  const actionUrl = escapeHtml(params.actionUrl);
  const expireMinutes = params.expireMinutes || 60;
  const userEmail = escapeHtml(params.userEmail);
  const year = new Date().getFullYear();
  const subject = "[Memoha] Xác minh địa chỉ email của bạn";
  const safeSubject = escapeHtml(subject);

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>${safeSubject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .email-card { padding: 24px 20px !important; }
      .button-cell { display: block !important; width: 100% !important; text-align: center !important; }
      .button-link { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F7F5F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">

  <!-- Preheader text (Hidden in email body, visible in inbox preview) -->
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #F7F5F0; opacity: 0;">
    Chào mừng bạn đến với Memoha! Vui lòng xác minh địa chỉ email để hoàn tất kích hoạt tài khoản. &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Outer canvas wrapper table -->
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F7F5F0; min-height: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px 48px 16px;">
        
        <!--[if (gte mso 9)|(IE)]>
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->

        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 600px; width: 100%; margin: 0 auto;">
          
          <!-- BRAND HEADER -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <span style="font-size: 24px; font-weight: 700; letter-spacing: 2px; color: #35302C; text-decoration: none; text-transform: uppercase;">
                      MEMOHA
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px;">
                    <span style="font-size: 12px; font-weight: 500; letter-spacing: 0.5px; color: #7A6E63; text-transform: uppercase;">
                      Personal CRM &amp; Trân Quý Mối Quan Hệ
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN WHITE CARD -->
          <tr>
            <td align="left" class="email-card" style="background-color: #FFFFFF; border: 1px solid #EBE5DF; border-radius: 12px; padding: 40px 36px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);">
              
              <!-- Greeting & Title -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 8px;">
                    <span style="display: inline-block; padding: 4px 12px; background-color: #F5EFEB; color: #4B443E; font-size: 12px; font-weight: 600; border-radius: 20px; letter-spacing: 0.3px;">
                      XÁC THỰC TÀI KHOẢN
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 22px; font-weight: 700; color: #35302C; line-height: 1.35; padding-top: 8px; padding-bottom: 16px;">
                    Chào mừng bạn đến với Memoha
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 12px;">
                    Xin chào <strong>${userName}</strong>,
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 28px;">
                    Cảm ơn bạn đã đăng ký tài khoản Memoha — nơi đồng hành cùng bạn lưu giữ những kỷ niệm quý giá và chăm sóc các mối quan hệ quan trọng. Vui lòng bấm vào nút bên dưới để xác minh hòm thư và kích hoạt tài khoản của bạn.
                  </td>
                </tr>

                <!-- PRIMARY CTA BUTTON -->
                <tr>
                  <td align="center" class="button-cell" style="padding-bottom: 32px;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${actionUrl}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Xác minh tài khoản</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${actionUrl}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
                      Xác minh tài khoản &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>

                <!-- SECURITY NOTICE CALLOUT BOX -->
                <tr>
                  <td style="padding-bottom: 24px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF7F2; border: 1px solid #E5DED5; border-radius: 8px;">
                      <tr>
                        <td style="padding: 16px 20px;">
                          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 2px;">
                                &#9201;
                              </td>
                              <td style="padding-left: 8px; font-size: 13px; line-height: 1.6; color: #5C5247;">
                                <strong>Lưu ý bảo mật:</strong> Liên kết xác minh này sẽ hết hạn sau <strong>${expireMinutes} phút</strong> (1 giờ) kể từ lúc phát hành.
                              </td>
                            </tr>
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 8px;">
                                &#128274;
                              </td>
                              <td style="padding-left: 8px; padding-top: 6px; font-size: 13px; line-height: 1.6; color: #5C5247;">
                                Nếu bạn không thực hiện đăng ký tài khoản Memoha, bạn hoàn toàn có thể an tâm bỏ qua email này. Tài khoản sẽ không được kích hoạt nếu chưa xác minh.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- FALLBACK TEXT LINK -->
                <tr>
                  <td style="border-top: 1px solid #EBE5DF; padding-top: 20px;">
                    <p style="font-size: 13px; line-height: 1.6; color: #7A6E63; margin: 0 0 8px 0;">
                      Nếu nút bấm phía trên không hoạt động, vui lòng sao chép và dán toàn bộ liên kết sau vào thanh địa chỉ trình duyệt:
                    </p>
                    <p style="font-size: 12px; line-height: 1.5; color: #4B443E; margin: 0; word-break: break-all;">
                      <a href="${actionUrl}" target="_blank" style="color: #4B443E; text-decoration: underline;">
                        ${actionUrl}
                      </a>
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td align="center" style="padding-top: 32px; padding-bottom: 12px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388; padding-bottom: 8px;">
                    Bạn nhận được thư này vì địa chỉ <strong>${userEmail}</strong> vừa được dùng để đăng ký tài khoản tại Memoha.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; ${year} Memoha. Lưu giữ ký ức, trân quý người thương.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->

      </td>
    </tr>
  </table>

</body>
</html>`;

  const text = `Chào mừng bạn đến với Memoha!

Xin chào ${params.userName?.trim() || "bạn"},

Cảm ơn bạn đã đăng ký tài khoản Memoha — nơi đồng hành cùng bạn lưu giữ những kỷ niệm quý giá và chăm sóc các mối quan hệ quan trọng.

Vui lòng truy cập liên kết sau để xác minh địa chỉ email và kích hoạt tài khoản của bạn (liên kết có hiệu lực trong ${expireMinutes} phút):
${params.actionUrl}

Lưu ý bảo mật: Nếu bạn không thực hiện đăng ký tài khoản Memoha, bạn hoàn toàn có thể an tâm bỏ qua email này. Tài khoản sẽ không được kích hoạt nếu chưa xác minh.

---
© ${year} Memoha. Lưu giữ ký ức, trân quý người thương.`;

  return { subject, html, text };
}

/**
 * 2. Template: Yêu cầu đặt lại mật khẩu
 */
export function buildResetPasswordEmail(params: ResetPasswordEmailParams): { subject: string; html: string; text: string } {
  const userName = escapeHtml(params.userName?.trim() || "bạn");
  const actionUrl = escapeHtml(params.actionUrl);
  const expireMinutes = params.expireMinutes || 30;
  const userEmail = escapeHtml(params.userEmail);
  const year = new Date().getFullYear();
  const subject = "[Memoha] Yêu cầu đặt lại mật khẩu";
  const safeSubject = escapeHtml(subject);

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>${safeSubject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .email-card { padding: 24px 20px !important; }
      .button-cell { display: block !important; width: 100% !important; text-align: center !important; }
      .button-link { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F7F5F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">

  <!-- Preheader text -->
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #F7F5F0; opacity: 0;">
    Bạn đã yêu cầu đặt lại mật khẩu tài khoản Memoha. Liên kết có hiệu lực trong ${expireMinutes} phút. &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Outer canvas wrapper table -->
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F7F5F0; min-height: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px 48px 16px;">
        
        <!--[if (gte mso 9)|(IE)]>
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->

        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 600px; width: 100%; margin: 0 auto;">
          
          <!-- BRAND HEADER -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <span style="font-size: 24px; font-weight: 700; letter-spacing: 2px; color: #35302C; text-decoration: none; text-transform: uppercase;">
                      MEMOHA
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px;">
                    <span style="font-size: 12px; font-weight: 500; letter-spacing: 0.5px; color: #7A6E63; text-transform: uppercase;">
                      Bảo Mật Tài Khoản
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN WHITE CARD -->
          <tr>
            <td align="left" class="email-card" style="background-color: #FFFFFF; border: 1px solid #EBE5DF; border-radius: 12px; padding: 40px 36px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);">
              
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 8px;">
                    <span style="display: inline-block; padding: 4px 12px; background-color: #FEF3C7; color: #92400E; font-size: 12px; font-weight: 600; border-radius: 20px; letter-spacing: 0.3px;">
                      &#128273; ĐẶT LẠI MẬT KHẨU
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 22px; font-weight: 700; color: #35302C; line-height: 1.35; padding-top: 8px; padding-bottom: 16px;">
                    Yêu cầu đặt lại mật khẩu của bạn
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 12px;">
                    Xin chào <strong>${userName}</strong>,
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 28px;">
                    Chúng tôi nhận được yêu cầu thiết lập mật khẩu mới cho tài khoản Memoha gắn liền với hòm thư này. Vui lòng bấm vào nút bên dưới để tạo mật khẩu mới an toàn:
                  </td>
                </tr>

                <!-- PRIMARY CTA BUTTON -->
                <tr>
                  <td align="center" class="button-cell" style="padding-bottom: 32px;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${actionUrl}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Đặt lại mật khẩu</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${actionUrl}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
                      Đặt lại mật khẩu &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>

                <!-- SECURITY WARNING CALLOUT BOX -->
                <tr>
                  <td style="padding-bottom: 24px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px;">
                      <tr>
                        <td style="padding: 16px 20px;">
                          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 2px;">
                                &#9888;&#65039;
                              </td>
                              <td style="padding-left: 8px; font-size: 13px; line-height: 1.6; color: #92400E;">
                                <strong>Thời hạn liên kết:</strong> Liên kết này chỉ có hiệu lực duy nhất một lần trong vòng <strong>${expireMinutes} phút</strong>.
                              </td>
                            </tr>
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 8px;">
                                &#128737;&#65039;
                              </td>
                              <td style="padding-left: 8px; padding-top: 6px; font-size: 13px; line-height: 1.6; color: #92400E;">
                                <strong>Tuyệt đối không chia sẻ:</strong> Không gửi email này hoặc đường dẫn cho bất kỳ ai. Đội ngũ Memoha sẽ không bao giờ hỏi mật khẩu của bạn.
                              </td>
                            </tr>
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 8px;">
                                &#10003;
                              </td>
                              <td style="padding-left: 8px; padding-top: 6px; font-size: 13px; line-height: 1.6; color: #92400E;">
                                Nếu bạn <strong>không</strong> gửi yêu cầu này, hãy yên tâm bỏ qua thư này. Mật khẩu hiện tại của bạn vẫn được bảo vệ an toàn tuyệt đối.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- FALLBACK TEXT LINK -->
                <tr>
                  <td style="border-top: 1px solid #EBE5DF; padding-top: 20px;">
                    <p style="font-size: 13px; line-height: 1.6; color: #7A6E63; margin: 0 0 8px 0;">
                      Nếu nút bấm phía trên không hoạt động, vui lòng sao chép và dán toàn bộ liên kết sau vào trình duyệt:
                    </p>
                    <p style="font-size: 12px; line-height: 1.5; color: #4B443E; margin: 0; word-break: break-all;">
                      <a href="${actionUrl}" target="_blank" style="color: #4B443E; text-decoration: underline;">
                        ${actionUrl}
                      </a>
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td align="center" style="padding-top: 32px; padding-bottom: 12px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388; padding-bottom: 8px;">
                    Thư này được gửi đến tài khoản <strong>${userEmail}</strong> theo yêu cầu đặt lại mật khẩu từ hệ thống.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; ${year} Memoha. Lưu giữ ký ức, trân quý người thương.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->

      </td>
    </tr>
  </table>

</body>
</html>`;

  const text = `Yêu cầu đặt lại mật khẩu Memoha

Xin chào ${params.userName?.trim() || "bạn"},

Chúng tôi nhận được yêu cầu thiết lập mật khẩu mới cho tài khoản Memoha gắn liền với hòm thư này.

Vui lòng truy cập liên kết sau để tạo mật khẩu mới (liên kết có hiệu lực duy nhất một lần trong ${expireMinutes} phút):
${params.actionUrl}

Lưu ý bảo mật: Tuyệt đối không chia sẻ email này hoặc đường dẫn cho bất kỳ ai. Nếu bạn không gửi yêu cầu này, hãy yên tâm bỏ qua thư này. Mật khẩu hiện tại của bạn vẫn được bảo vệ an toàn.

---
© ${year} Memoha. Lưu giữ ký ức, trân quý người thương.`;

  return { subject, html, text };
}

/**
 * 3. Template: Mật khẩu đã được thay đổi thành công
 */
export function buildPasswordChangedEmail(params: PasswordChangedEmailParams): { subject: string; html: string; text: string } {
  const userName = escapeHtml(params.userName?.trim() || "bạn");
  const userEmail = escapeHtml(params.userEmail);
  const resetPasswordUrl = escapeHtml(params.resetPasswordUrl);
  const changeTime = escapeHtml(params.changeTime || new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }));
  const year = new Date().getFullYear();
  const subject = "[Memoha] Thông báo: Mật khẩu của bạn đã được thay đổi thành công";
  const safeSubject = escapeHtml(subject);

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>${safeSubject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .email-card { padding: 24px 20px !important; }
      .button-cell { display: block !important; width: 100% !important; text-align: center !important; }
      .button-link { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F7F5F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">

  <!-- Preheader text -->
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #F7F5F0; opacity: 0;">
    Mật khẩu tài khoản Memoha vừa được thay đổi. Mọi phiên đăng nhập cũ đã được tự động thu hồi an toàn. &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Outer canvas wrapper table -->
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F7F5F0; min-height: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px 48px 16px;">
        
        <!--[if (gte mso 9)|(IE)]>
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->

        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 600px; width: 100%; margin: 0 auto;">
          
          <!-- BRAND HEADER -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <span style="font-size: 24px; font-weight: 700; letter-spacing: 2px; color: #35302C; text-decoration: none; text-transform: uppercase;">
                      MEMOHA
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px;">
                    <span style="font-size: 12px; font-weight: 500; letter-spacing: 0.5px; color: #7A6E63; text-transform: uppercase;">
                      Cảnh Báo Bảo Mật
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN WHITE CARD -->
          <tr>
            <td align="left" class="email-card" style="background-color: #FFFFFF; border: 1px solid #EBE5DF; border-radius: 12px; padding: 40px 36px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);">
              
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 8px;">
                    <span style="display: inline-block; padding: 4px 12px; background-color: #DEF7EC; color: #03543F; font-size: 12px; font-weight: 600; border-radius: 20px; letter-spacing: 0.3px;">
                      &#10004; BẢO MẬT HOÀN TẤT
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 22px; font-weight: 700; color: #35302C; line-height: 1.35; padding-top: 8px; padding-bottom: 16px;">
                    Mật khẩu đã được thay đổi thành công
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 12px;">
                    Xin chào <strong>${userName}</strong>,
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 24px;">
                    Chúng tôi gửi email này để xác nhận mật khẩu cho tài khoản Memoha của bạn đã được cập nhật thành công lúc <strong>${changeTime}</strong>.
                  </td>
                </tr>

                <!-- SECURITY MEASURE CONFIRMATION BOX -->
                <tr>
                  <td style="padding-bottom: 28px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F8FAF9; border: 1px solid #E2ECE6; border-radius: 8px;">
                      <tr>
                        <td style="padding: 16px 20px;">
                          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                              <td valign="top" width="22" style="font-size: 16px; line-height: 1; padding-top: 2px;">
                                &#128272;
                              </td>
                              <td style="padding-left: 8px; font-size: 13.5px; line-height: 1.6; color: #2D4A3E;">
                                <strong>Biện pháp an toàn tự động:</strong> Để bảo vệ dữ liệu cá nhân của bạn, hệ thống đã <strong>thu hồi toàn bộ các phiên đăng nhập cũ</strong> trên tất cả thiết bị và trình duyệt. Bạn có thể sử dụng mật khẩu mới để đăng nhập lại.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- URGENT INCIDENT WARNING BOX (RED) -->
                <tr>
                  <td style="padding-bottom: 16px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px;">
                      <tr>
                        <td style="padding: 20px 20px;">
                          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                              <td valign="top" width="24" style="font-size: 18px; line-height: 1;">
                                &#128680;
                              </td>
                              <td style="padding-left: 10px;">
                                <div style="font-size: 14px; font-weight: 700; color: #991B1B; margin-bottom: 6px;">
                                  Bạn KHÔNG thực hiện thay đổi này?
                                </div>
                                <div style="font-size: 13px; line-height: 1.6; color: #991B1B; margin-bottom: 14px;">
                                  Nếu bạn không yêu cầu đổi mật khẩu, rất có thể tài khoản của bạn đã bị truy cập trái phép. Vui lòng bấm vào nút khẩn cấp bên dưới để đặt lại mật khẩu và khóa phiên truy cập ngay lập tức:
                                </div>
                                <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                                  <tr>
                                    <td>
                                      <!--[if mso]>
                                      <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${resetPasswordUrl}" style="height:40px;v-text-anchor:middle;width:220px;" arcsize="16%" stroke="f" fillcolor="#DC2626">
                                      <w:anchorlock/>
                                      <center style="color:#FFFFFF;font-family:sans-serif;font-size:13px;font-weight:600;">Khóa &amp; Đặt lại mật khẩu ngay</center>
                                      </v:roundrect>
                                      <![endif]-->
                                      <!--[if !mso]><!-->
                                      <a href="${resetPasswordUrl}" target="_blank" style="background-color: #DC2626; color: #FFFFFF; display: inline-block; font-size: 13px; font-weight: 600; text-decoration: none; padding: 10px 20px; border-radius: 6px; border: 1px solid #DC2626;">
                                        Khóa &amp; Đặt lại mật khẩu ngay &rarr;
                                      </a>
                                      <!--<![endif]-->
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td align="center" style="padding-top: 32px; padding-bottom: 12px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388; padding-bottom: 8px;">
                    Email thông báo an ninh quan trọng được gửi tự động tới <strong>${userEmail}</strong>.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; ${year} Memoha. Lưu giữ ký ức, trân quý người thương.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->

      </td>
    </tr>
  </table>

</body>
</html>`;

  const text = `Thông báo an ninh Memoha: Mật khẩu đã được thay đổi thành công

Xin chào ${params.userName?.trim() || "bạn"},

Chúng tôi gửi email này để xác nhận mật khẩu cho tài khoản Memoha của bạn đã được cập nhật thành công lúc ${changeTime}.

Biện pháp an toàn tự động: Để bảo vệ dữ liệu cá nhân của bạn, hệ thống đã thu hồi toàn bộ các phiên đăng nhập cũ trên tất cả thiết bị và trình duyệt.

BẠN KHÔNG THỰC HIỆN THAY ĐỔI NÀY?
Nếu bạn không yêu cầu đổi mật khẩu, rất có thể tài khoản của bạn đã bị truy cập trái phép. Vui lòng đặt lại mật khẩu khẩn cấp tại:
${params.resetPasswordUrl}

---
© ${year} Memoha. Lưu giữ ký ức, trân quý người thương.`;

  return { subject, html, text };
}

/**
 * 4. Template: Lời nhắc dịp quan trọng (Reminder Email)
 */
export function buildReminderTemplate(params: ReminderEmailParams): { subject: string; html: string; text: string } {
  const userName = escapeHtml(params.userName);
  const eventTitle = escapeHtml(params.eventTitle);
  const occurrenceDate = escapeHtml(params.occurrenceDate);
  const offsetDays = params.offsetDays;
  const eventsUrl = escapeHtml(params.eventsUrl);
  const settingsUrl = escapeHtml(params.settingsUrl);
  const year = new Date().getFullYear();
  const subject = `[Memoha] Lời nhắc: ${params.eventTitle} còn ${offsetDays} ngày`;
  const safeSubject = escapeHtml(subject);

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>${safeSubject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .email-card { padding: 24px 20px !important; }
      .button-cell { display: block !important; width: 100% !important; text-align: center !important; }
      .button-link { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F7F5F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">

  <!-- Preheader text -->
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #F7F5F0; opacity: 0;">
    Dịp quan trọng ${eventTitle} sẽ diễn ra vào ngày ${occurrenceDate} (còn ${offsetDays} ngày nữa). &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Outer canvas wrapper table -->
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F7F5F0; min-height: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px 48px 16px;">
        
        <!--[if (gte mso 9)|(IE)]>
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->

        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 600px; width: 100%; margin: 0 auto;">
          
          <!-- BRAND HEADER -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <span style="font-size: 24px; font-weight: 700; letter-spacing: 2px; color: #35302C; text-decoration: none; text-transform: uppercase;">
                      MEMOHA
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px;">
                    <span style="font-size: 12px; font-weight: 500; letter-spacing: 0.5px; color: #7A6E63; text-transform: uppercase;">
                      Nhắc Nhở Dịp Ý Nghĩa
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN WHITE CARD -->
          <tr>
            <td align="left" class="email-card" style="background-color: #FFFFFF; border: 1px solid #EBE5DF; border-radius: 12px; padding: 40px 36px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);">
              
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 8px;">
                    <span style="display: inline-block; padding: 4px 12px; background-color: #F5EFEB; color: #4B443E; font-size: 12px; font-weight: 600; border-radius: 20px; letter-spacing: 0.3px;">
                      &#128197; LỜI NHẮC TỪ MEMOHA
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 22px; font-weight: 700; color: #35302C; line-height: 1.35; padding-top: 8px; padding-bottom: 16px;">
                    Khoảnh khắc quan trọng sắp đến
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 12px;">
                    Chào bạn <strong>${userName}</strong>,
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 24px;">
                    Một dịp quan trọng bạn đã lưu giữ đang đến gần. Hãy dành chút thời gian chuẩn bị để khoảnh khắc bên người thương trọn vẹn và ấm áp hơn bao giờ hết:
                  </td>
                </tr>

                <!-- EVENT HIGHLIGHT CARD -->
                <tr>
                  <td style="padding-bottom: 28px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; border: 1px solid #E5DFD7; border-radius: 10px;">
                      <tr>
                        <td style="padding: 24px;">
                          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                              <td style="font-size: 18px; font-weight: 700; color: #35302C; line-height: 1.4; padding-bottom: 8px;">
                                ${eventTitle}
                              </td>
                            </tr>
                            <tr>
                              <td style="font-size: 14px; line-height: 1.6; color: #5C5247; padding-bottom: 12px;">
                                Ngày diễn ra: <strong style="color: #35302C;">${occurrenceDate}</strong>
                              </td>
                            </tr>
                            <tr>
                              <td>
                                <span style="display: inline-block; padding: 4px 10px; background-color: #4B443E; color: #FAF8F5; font-size: 12px; font-weight: 600; border-radius: 6px;">
                                  Còn ${offsetDays} ngày nữa
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- PRIMARY CTA BUTTON -->
                <tr>
                  <td align="center" class="button-cell" style="padding-bottom: 24px;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${eventsUrl}" style="height:48px;v-text-anchor:middle;width:280px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Xem chi tiết sự kiện trên Memoha</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${eventsUrl}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
                      Xem chi tiết sự kiện trên Memoha &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- FOOTER & NOTIFICATION PREFERENCES -->
          <tr>
            <td align="center" style="padding-top: 32px; padding-bottom: 12px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388; padding-bottom: 8px;">
                    Bạn nhận được email này vì đã bật tính năng thông báo dịp quan trọng trong tài khoản Memoha.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388; padding-bottom: 8px;">
                    Bạn có thể quản lý hoặc tắt thông báo bất cứ lúc nào tại 
                    <a href="${settingsUrl}" target="_blank" style="color: #4B443E; font-weight: 500; text-decoration: underline;">
                      Cài đặt sự kiện
                    </a>.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; ${year} Memoha. Lưu giữ ký ức, trân quý người thương.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->

      </td>
    </tr>
  </table>

</body>
</html>`;

  const text = `Chào bạn ${params.userName},

Dịp quan trọng "${params.eventTitle}" sẽ diễn ra vào ngày ${occurrenceDate} (còn ${offsetDays} ngày nữa).

Xem chi tiết tại: ${params.eventsUrl}

Quản lý thông báo tại: ${params.settingsUrl}

---
© ${year} Memoha. Lưu giữ ký ức, trân quý người thương.`;

  return { subject, html, text };
}
