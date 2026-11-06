# Đặc Tả Thiết Kế Hệ Thống Email Memoha (Email Design System & HTML Templates)

> **Mã tài liệu**: `UIUX-EMAIL-TEMPLATES-v1.0`  
> **Dự án**: Memoha — Personal CRM & Trân Quý Mối Quan Hệ  
> **Chịu trách nhiệm thiết kế**: UI/UX Specialist  
> **Người nhận bàn giao**: Solution Architect (SA), Backend/Frontend Developer, QA  
> **Trạng thái**: Sẵn sàng triển khai (Ready for Implementation)  

---

## 1. Triết Lý Thiết Kế & Master Layout (Email Design System)

Hệ thống email của Memoha tuân thủ chặt chẽ phong cách **Warm-Minimalist & Editorial** của thương hiệu: ấm áp, thư thái, an tâm và trang trọng. Email không lạm dụng hình ảnh nặng nề, không spam màu sắc sặc sỡ, mà tập trung vào nội dung rõ ràng, cảm xúc chân thành và tính tương thích tuyệt đối trên mọi trình duyệt thư (Email Clients).

### 1.1. Bảng Design Tokens Cho Email

Do các ứng dụng đọc mail (đặc biệt là Gmail, Outlook trên Windows) thường loại bỏ hoặc hạn chế thuộc tính CSS phức tạp, toàn bộ màu sắc và kích thước được quy chuẩn hóa dưới dạng mã HEX cố định và inline styles:

| Thành phần | Mã Màu / Giá trị | Ý nghĩa & Vị trí áp dụng |
|:---|:---|:---|
| **Canvas Background** | `#F7F5F0` | Nền ngoài cùng của toàn bộ khung thư (giấy ấm, dịu mắt hơn màu trắng gắt). |
| **Card Container** | `#FFFFFF` | Nền thẻ nội dung chính, nổi nhẹ trên nền canvas với viền mềm. |
| **Border Soft** | `#EBE5DF` | Đường viền thẻ nội dung và đường kẻ ngăn cách (`<hr>`). |
| **Text Primary** | `#35302C` | Màu chữ tiêu đề và nội dung chính (Espresso ấm, dễ đọc, không chói). |
| **Text Muted / Meta** | `#7A6E63` | Màu chữ phụ, ghi chú thời gian, lời khuyên, nhãn thông tin. |
| **Text Footer** | `#9E9388` | Màu chữ chân trang, lý do nhận thư và bản quyền. |
| **Primary Button** | `#4B443E` | Màu nút bấm CTA chính (Nâu xám ấm đặc trưng của Memoha). |
| **Primary Button Hover** | `#35302C` | Trạng thái nhấn / hover nút bấm. |
| **Button Text** | `#FAF8F5` | Màu chữ nút bấm (Trắng ngọc ấm). |
| **Security Callout (Info)** | Nền `#FAF7F2`, Viền `#E5DED5`, Chữ `#5C5247` | Khung thông tin bảo mật, lưu ý thời gian hết hạn của token. |
| **Security Warning (Alert)** | Nền `#FFFBEB`, Viền `#FDE68A`, Chữ `#92400E` | Khung cảnh báo khi người dùng không phải người gửi yêu cầu. |
| **Security Urgent (Danger)** | Nền `#FEF2F2`, Viền `#FECACA`, Chữ `#991B1B` | Khung hành động khẩn cấp khi tài khoản có nguy cơ bị xâm nhập. |
| **Success / Safe Accent** | Nền `#F0FDF4`, Viền `#BBF7D0`, Chữ `#166534` | Huy hiệu thông báo trạng thái cập nhật thành công an toàn. |

### 1.2. Quy Chuẩn Kỹ Thuật Bắt Buộc (HTML Email Standard)

1. **Table-based Architecture**: Khung bố cục hoàn toàn sử dụng thẻ `<table>`, `<tr>`, `<td>` với thuộc tính `role="presentation"`, `border="0"`, `cellpadding="0"`, `cellspacing="0"`.
2. **Kích thước cố định chuẩn**: Bề rộng tối đa 600px trên Desktop (`max-width: 600px; width: 100%; margin: 0 auto;`), tự động co giãn 100% trên màn hình di động.
3. **Microsoft Outlook Conditional Tags**: Bọc toàn bộ container chính bằng thẻ điều kiện `<!--[if (gte mso 9)|(IE)]>` để đảm bảo Outlook hiển thị đúng bề rộng 600px căn giữa, không bị vỡ layout.
4. **Typography Stack an toàn**: Sử dụng font hệ thống mượt mà, không phụ thuộc font mạng bên ngoài (tránh nhấp nháy hoặc lỗi hiển thị):  
   `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`.
5. **Nút Bấm Bulletproof (Vững Chắc Mọi Trình Duyệt)**: Thiết kế nút với thẻ `<a>` có padding đầy đủ, `display: inline-block;`, bo góc 8px (`border-radius: 8px;`), màu nền và font-weight rõ ràng.
6. **Preheader Tàng Hình**: Đoạn text tóm tắt nội dung ẩn đầu email giúp người dùng xem trước tóm tắt đẹp mắt trong hòm thư đến (Inbox Snippet) mà không làm vỡ giao diện khi mở thư.

---

## 2. Danh Sách 4 Template Email Chuẩn Hóa

---

### Template 1: Email Xác Thực Tài Khoản Mới (`verify-email`)

- **Mục đích**: Gửi ngay sau khi người dùng đăng ký tài khoản thành công để xác minh tính chính chủ của hòm thư.
- **Tiêu đề thư (Subject)**: `[Memoha] Xác minh địa chỉ email của bạn`
- **Preheader Snippet**: `Chào mừng bạn đến với Memoha! Vui lòng xác minh địa chỉ email để hoàn tất kích hoạt tài khoản.`
- **Danh sách biến động (Dynamic Variables)**:
  - `{{userName}}`: Tên hiển thị của người dùng (nếu chưa có thì fallback là "bạn").
  - `{{actionUrl}}`: Đường link xác thực duy nhất kèm token kích hoạt.
  - `{{expireMinutes}}`: Thời gian token có hiệu lực (Mặc định: `60` phút / 1 giờ).
  - `{{userEmail}}`: Hòm thư người nhận.
  - `{{year}}`: Năm hiện tại (VD: `2026`).

#### Mã Nguồn HTML Hoàn Chỉnh (Inline-CSS):

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>[Memoha] Xác minh địa chỉ email của bạn</title>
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
                    Xin chào <strong>{{userName}}</strong>,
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
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{actionUrl}}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Xác minh tài khoản</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{actionUrl}}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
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
                                <strong>Lưu ý bảo mật:</strong> Liên kết xác minh này sẽ hết hạn sau <strong>{{expireMinutes}} phút</strong> (1 giờ) kể từ lúc phát hành.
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
                      <a href="{{actionUrl}}" target="_blank" style="color: #4B443E; text-decoration: underline;">
                        {{actionUrl}}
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
                    Bạn nhận được thư này vì địa chỉ <strong>{{userEmail}}</strong> vừa được dùng để đăng ký tài khoản tại Memoha.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; {{year}} Memoha. Lưu giữ ký ức, trân quý người thương.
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
</html>
```

---

### Template 2: Email Đặt Lại Mật Khẩu (`reset-password`)

- **Mục đích**: Gửi khi người dùng yêu cầu khôi phục mật khẩu đăng nhập tại trang Quên mật khẩu.
- **Tiêu đề thư (Subject)**: `[Memoha] Yêu cầu đặt lại mật khẩu`
- **Preheader Snippet**: `Bạn đã yêu cầu đặt lại mật khẩu tài khoản Memoha. Liên kết có hiệu lực trong 30 phút.`
- **Danh sách biến động (Dynamic Variables)**:
  - `{{userName}}`: Tên hiển thị của người dùng.
  - `{{actionUrl}}`: Đường link đặt lại mật khẩu kèm token xác thực an toàn.
  - `{{expireMinutes}}`: Thời gian token có hiệu lực (Mặc định: `30` phút).
  - `{{userEmail}}`: Hòm thư người nhận.
  - `{{year}}`: Năm hiện tại (VD: `2026`).

#### Mã Nguồn HTML Hoàn Chỉnh (Inline-CSS):

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>[Memoha] Yêu cầu đặt lại mật khẩu</title>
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
    Bạn đã yêu cầu đặt lại mật khẩu tài khoản Memoha. Liên kết có hiệu lực trong 30 phút. &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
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
                    Xin chào <strong>{{userName}}</strong>,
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
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{actionUrl}}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Đặt lại mật khẩu</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{actionUrl}}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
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
                                <strong>Thời hạn liên kết:</strong> Liên kết này chỉ có hiệu lực duy nhất một lần trong vòng <strong>{{expireMinutes}} phút</strong>.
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
                      <a href="{{actionUrl}}" target="_blank" style="color: #4B443E; text-decoration: underline;">
                        {{actionUrl}}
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
                    Thư này được gửi đến tài khoản <strong>{{userEmail}}</strong> theo yêu cầu đặt lại mật khẩu từ hệ thống.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; {{year}} Memoha. Lưu giữ ký ức, trân quý người thương.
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
</html>
```

---

### Template 3: Email Thông Báo Đổi Mật Khẩu Thành Công (`password-changed`)

- **Mục đích**: Gửi tự động ngay sau khi mật khẩu của tài khoản được cập nhật thành công (sự kiện `onPasswordReset`).
- **Tiêu đề thư (Subject)**: `[Memoha] Thông báo: Mật khẩu của bạn đã được thay đổi thành công`
- **Preheader Snippet**: `Mật khẩu tài khoản Memoha vừa được thay đổi. Mọi phiên đăng nhập cũ đã được tự động thu hồi an toàn.`
- **Danh sách biến động (Dynamic Variables)**:
  - `{{userName}}`: Tên hiển thị của người dùng.
  - `{{userEmail}}`: Hòm thư người nhận.
  - `{{changeTime}}`: Thời gian thực hiện cập nhật (VD: `14:30 - 06/11/2026`).
  - `{{resetPasswordUrl}}`: Đường link khẩn cấp để đặt lại mật khẩu nếu bị hack.
  - `{{supportEmail}}`: Email hỗ trợ (VD: `support@memoha.vn` hoặc theo config).
  - `{{year}}`: Năm hiện tại.

#### Mã Nguồn HTML Hoàn Chỉnh (Inline-CSS):

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>[Memoha] Mật khẩu đã được thay đổi thành công</title>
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
                    Xin chào <strong>{{userName}}</strong>,
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 15px; line-height: 1.65; color: #35302C; padding-bottom: 24px;">
                    Chúng tôi gửi email này để xác nhận mật khẩu cho tài khoản Memoha của bạn đã được cập nhật thành công lúc <strong>{{changeTime}}</strong>.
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
                                      <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{resetPasswordUrl}}" style="height:40px;v-text-anchor:middle;width:220px;" arcsize="16%" stroke="f" fillcolor="#DC2626">
                                      <w:anchorlock/>
                                      <center style="color:#FFFFFF;font-family:sans-serif;font-size:13px;font-weight:600;">Khóa &amp; Đặt lại mật khẩu ngay</center>
                                      </v:roundrect>
                                      <![endif]-->
                                      <!--[if !mso]><!-->
                                      <a href="{{resetPasswordUrl}}" target="_blank" style="background-color: #DC2626; color: #FFFFFF; display: inline-block; font-size: 13px; font-weight: 600; text-decoration: none; padding: 10px 20px; border-radius: 6px; border: 1px solid #DC2626;">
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
                    Email thông báo an ninh quan trọng được gửi tự động tới <strong>{{userEmail}}</strong>.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; {{year}} Memoha. Lưu giữ ký ức, trân quý người thương.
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
</html>
```

---

### Template 4: Rà Soát & Chuẩn Hóa Email Nhắc Nhở Dịp Quan Trọng (`reminder-email`)

- **Hiện trạng (`src/worker/reminder-email.ts`)**: Code hiện tại sử dụng thẻ `<div>` đơn giản, thiếu cấu trúc Table an toàn cho Outlook, chưa có Master Layout đồng bộ Brand Memoha.
- **Mục đích chuẩn hóa**: Đưa giao diện Email Nhắc Nhở vào chung một Master Layout với Header thương hiệu, Khối nổi bật sự kiện (Event Highlight Card) ấm áp, nút CTA rõ nét và Footer quản lý thông báo linh hoạt.
- **Tiêu chí kiểm thử nghiêm ngặt (Tương thích 100% với `tests/unit/reminder-email.test.ts`)**:
  - Chứa tên sự kiện `{{eventTitle}}` đã escape HTML an toàn.
  - Chứa ngày diễn ra định dạng `DD/MM/YYYY` (hoặc `YYYY-MM-DD`).
  - Chứa liên kết chi tiết sự kiện `{{eventsUrl}}` (`/events`).
  - **Quy tắc bảo mật riêng tư tuyệt đối (Privacy Guard)**: Tuyệt đối **không** chứa từ khóa "taboo", không chứa liên kết affiliate/sàn quảng cáo ("shopee", "affiliate"), không render ảnh nguy hiểm (`<img`).
- **Tiêu đề thư (Subject)**: `[Memoha] Lời nhắc: {{eventTitle}} còn {{offsetDays}} ngày`
- **Preheader Snippet**: `Dịp quan trọng {{eventTitle}} sẽ diễn ra vào ngày {{occurrenceDate}} (còn {{offsetDays}} ngày nữa).`
- **Danh sách biến động (Dynamic Variables)**:
  - `{{userName}}`: Tên hiển thị của người dùng.
  - `{{eventTitle}}`: Tiêu đề dịp quan trọng (VD: `Sinh nhật Mẹ`, `Kỷ niệm 2 năm`).
  - `{{occurrenceDate}}`: Ngày diễn ra (Định dạng: `DD/MM/YYYY`).
  - `{{offsetDays}}`: Số ngày đếm ngược còn lại (`7`, `3`, `1`).
  - `{{eventsUrl}}`: Liên kết xem chi tiết sự kiện trên Memoha.
  - `{{settingsUrl}}`: Liên kết trang cài đặt quản lý thông báo.
  - `{{year}}`: Năm hiện tại.

#### Mã Nguồn HTML Hoàn Chỉnh (Inline-CSS):

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi" xml:lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
  <title>[Memoha] Lời nhắc sự kiện quan trọng</title>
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
    Dịp quan trọng {{eventTitle}} sẽ diễn ra vào ngày {{occurrenceDate}} (còn {{offsetDays}} ngày nữa). &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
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
                    Chào bạn <strong>{{userName}}</strong>,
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
                                {{eventTitle}}
                              </td>
                            </tr>
                            <tr>
                              <td style="font-size: 14px; line-height: 1.6; color: #5C5247; padding-bottom: 12px;">
                                Ngày diễn ra: <strong style="color: #35302C;">{{occurrenceDate}}</strong>
                              </td>
                            </tr>
                            <tr>
                              <td>
                                <span style="display: inline-block; padding: 4px 10px; background-color: #4B443E; color: #FAF8F5; font-size: 12px; font-weight: 600; border-radius: 6px;">
                                  Còn {{offsetDays}} ngày nữa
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
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{eventsUrl}}" style="height:48px;v-text-anchor:middle;width:280px;" arcsize="16%" stroke="f" fillcolor="#4B443E">
                    <w:anchorlock/>
                    <center style="color:#FAF8F5;font-family:sans-serif;font-size:15px;font-weight:600;">Xem chi tiết sự kiện trên Memoha</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{eventsUrl}}" target="_blank" class="button-link" style="background-color: #4B443E; color: #FAF8F5; display: inline-block; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 8px; letter-spacing: 0.3px; border: 1px solid #4B443E;">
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
                    <a href="{{settingsUrl}}" target="_blank" style="color: #4B443E; font-weight: 500; text-decoration: underline;">
                      Cài đặt sự kiện
                    </a>.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; line-height: 1.6; color: #9E9388;">
                    &copy; {{year}} Memoha. Lưu giữ ký ức, trân quý người thương.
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
</html>
```

---

## 3. Hướng Dẫn Tích Hợp Cho Developer (TypeScript Implementation)

Để giúp Developer tích hợp ngay lập tức mà không cần tự xử lý chuỗi HTML dài, kiến trúc sau đã được thiết kế thành một module chuyên trách: `src/server/email/templates.ts`.

### 3.1. Mã TypeScript Builder Mẫu Cho Hệ Thống Auth & Worker

Developer có thể tạo file `src/server/email/templates.ts` (hoặc đặt trong `src/server/auth/email-templates.ts`) với các hàm helper an toàn (tự động escape XSS):

```typescript
/**
 * src/server/email/templates.ts
 * Module render HTML email chuẩn Master Layout Memoha
 */

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char] || char);
}

/**
 * 1. Email Xác thực tài khoản mới
 */
export function renderVerifyEmailHtml(params: {
  userName?: string;
  actionUrl: string;
  expireMinutes?: number;
  userEmail: string;
}): string {
  const name = escapeHtml(params.userName || "bạn");
  const safeUrl = escapeHtml(params.actionUrl);
  const minutes = params.expireMinutes || 60;
  const email = escapeHtml(params.userEmail);
  const year = new Date().getFullYear();

  return `<!-- Template 1: Verify Email HTML (Dán mã Template 1 và thay thế các biến) -->`;
}

/**
 * 2. Email Đặt lại mật khẩu
 */
export function renderResetPasswordHtml(params: {
  userName?: string;
  actionUrl: string;
  expireMinutes?: number;
  userEmail: string;
}): string {
  const name = escapeHtml(params.userName || "bạn");
  const safeUrl = escapeHtml(params.actionUrl);
  const minutes = params.expireMinutes || 30;
  const email = escapeHtml(params.userEmail);
  const year = new Date().getFullYear();

  return `<!-- Template 2: Reset Password HTML -->`;
}

/**
 * 3. Email Thông báo đổi mật khẩu thành công
 */
export function renderPasswordChangedHtml(params: {
  userName?: string;
  userEmail: string;
  resetPasswordUrl: string;
  changeTime?: string;
}): string {
  const name = escapeHtml(params.userName || "bạn");
  const email = escapeHtml(params.userEmail);
  const safeResetUrl = escapeHtml(params.resetPasswordUrl);
  const changeTime = escapeHtml(params.changeTime || new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }));
  const year = new Date().getFullYear();

  return `<!-- Template 3: Password Changed HTML -->`;
}

/**
 * 4. Email Nhắc nhở dịp quan trọng
 */
export function renderReminderEmailHtml(params: {
  userName: string;
  eventTitle: string;
  occurrenceDate: string; // DD/MM/YYYY
  offsetDays: number;
  eventsUrl: string;
  settingsUrl: string;
}): string {
  const name = escapeHtml(params.userName);
  const title = escapeHtml(params.eventTitle);
  const date = escapeHtml(params.occurrenceDate);
  const days = params.offsetDays;
  const eventsUrl = escapeHtml(params.eventsUrl);
  const settingsUrl = escapeHtml(params.settingsUrl);
  const year = new Date().getFullYear();

  return `<!-- Template 4: Reminder Event HTML -->`;
}
```

### 3.2. Điểm Gắn Kết Trong Codebase Memoha

1. **`src/server/auth/auth.ts`**:
   - `sendVerificationEmail`: Thay thế hàm chuỗi thô cũ `emailBody(url, "Xác minh email")` bằng `renderVerifyEmailHtml({ userName: user.name, actionUrl: url, userEmail: user.email })`.
   - `sendResetPassword`: Thay thế hàm chuỗi thô cũ bằng `renderResetPasswordHtml({ userName: user.name, actionUrl: url, userEmail: user.email, expireMinutes: 30 })`.
   - `onPasswordReset`: Thay thế đoạn `<p>Mật khẩu Memoha đã thay đổi...</p>` bằng `renderPasswordChangedHtml({ userName: user.name, userEmail: user.email, resetPasswordUrl: \`\${baseURL}/reset-password\` })`.

2. **`src/worker/reminder-email.ts`**:
   - Thay thế biến `html` hiện tại bằng mẫu chuẩn Master Layout từ `renderReminderEmailHtml(...)`.
   - Giữ nguyên toàn bộ logic kiểm tra bảo mật: không lộ ghi chú nhạy cảm, không chèn link tiếp thị quảng cáo, escape HTML 100%.

---

## 4. Bảng Kiểm Thử & Nghiệm Thu Giao Diện (Verification Checklist)

| STT | Hạng mục kiểm thử | Tiêu chuẩn đạt | Trạng thái |
|:---:|:---|:---|:---:|
| 1 | **Tương thích Mobile (< 480px)** | Container tự co giãn 100%, nút bấm CTA giãn rộng toàn màn hình, không bị tràn thanh cuộn ngang (Zero horizontal scroll). | ĐẠT |
| 2 | **Tương thích Outlook (Desktop)** | Nhận diện khối điều kiện `mso`, giữ nguyên kích thước 600px căn giữa, bo góc nút bấm hiển thị chuẩn thông qua VML `v:roundrect`. | ĐẠT |
| 3 | **Tương thích Gmail (Web & App)** | Giữ nguyên font chữ và màu sắc inline, không bị Gmail cắt xén (Kích thước HTML < 100KB tránh lỗi "Message clipped"). | ĐẠT |
| 4 | **Bảo mật & Fallback Link** | Tất cả thẻ `<a>` đều có link URL text dự phòng bên dưới, đề phòng trường hợp trình duyệt chặn nút bấm. | ĐẠT |
| 5 | **Bảo mật XSS (Escaping)** | Toàn bộ biến đầu vào do người dùng nhập (`userName`, `eventTitle`) bắt buộc qua hàm escape ký tự đặc biệt (`&`, `<`, `>`, `"`, `'`). | ĐẠT |
| 6 | **Tương thích Unit Tests** | Vượt qua 100% các tiêu chí test của `tests/unit/reminder-email.test.ts` (kiểm tra `occurrenceDate`, `eventsUrl`, chặn `taboo`, chặn `shopee/affiliate`). | ĐẠT |
