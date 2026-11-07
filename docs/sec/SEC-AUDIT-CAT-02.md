# Báo Cáo Kiểm Toán Bảo Mật (Security Audit) - CAT-02 (NHA-71)
### Module: Kết Nối AccessTrade & Tự Động Hóa Danh Mục Quà Tặng AI

- **Thời điểm kiểm toán**: 2026-11-07 08:05 UTC
- **Mã nhiệm vụ**: `NHA-71` (Pha 4)
- **Tài liệu đối chiếu**: `/srv/openbot/Shared/specs/CAT-02-SECURITY-DESIGN-REVIEW.md`
- **Môi trường thử nghiệm**: Live Container Stack (`memoha-web-1`, `memoha-worker-1`, `memoha-db-1`) trên `http://127.0.0.1:3000` (Node.js v24.22.2)
- **Git Commit kiểm tra**: `9296b91`
- **Trạng thái sức khỏe hệ thống**: `http://127.0.0.1:3000/api/health` -> `HTTP 200 OK {"status":"ok"}`
- **Kết luận chung**: **PASS TOÀN DIỆN (5/5 tiêu chí nghiệm thu đạt yêu cầu)**

---

## 1. Kết Quả Kiểm Toán Chi Tiết Theo Tiêu Chí

### 1.1. Bảo Vệ Bí Mật & Che Mặt Nạ Khóa (`ACCESSTRADE_API_KEY` & `CATALOG_ENCRYPTION_KEY`) — KẾT QUẢ: PASS
- **Lưu trữ mã hóa Database**:
  - Bảng `dbo.CatalogAffiliateSettings` định nghĩa trường `api_key varbinary(4096) NULL`.
  - Phân quyền nguyên tắc đặc quyền tối thiểu (Least Privilege) tại migration `V029`:
    - `GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogAffiliateSettings TO memoha_catalog;`
    - `DENY SELECT,INSERT,UPDATE,DELETE ON dbo.CatalogAffiliateSettings TO memoha_runtime, memoha_auth, memoha_worker;`
    - Ngăn chặn hoàn toàn việc các worker hay auth runtime truy cập vào khóa tiếp thị.
- **Thuật toán mã hóa AES-256-GCM**:
  - Triển khai trong `src/features/catalog/accesstrade.ts`:
    - Khóa mã hóa `CATALOG_ENCRYPTION_KEY` kiểm tra độ dài nghiêm ngặt: định dạng 32-byte hex (`/^[a-f0-9]{64}$/i`).
    - Mỗi lần mã hóa sinh IV ngẫu nhiên 12 bytes (`crypto.randomBytes(12)`).
    - Authentication tag 16 bytes (`cipher.getAuthTag()`).
    - Định dạng nhị phân lưu trữ: `[version (1 byte = 0x01) | IV (12 bytes) | AuthTag (16 bytes) | Ciphertext]`.
    - Đã xác thực thực tế trong DB: record `setting_id = 53E2A461-9438-4FDD-9442-D853A6050125` lưu `key_bytes = 61` (1 + 12 + 16 + 32 bytes cipher).
    - Tính toàn vẹn dữ liệu: Khi giả lập sửa đổi dù chỉ 1 bit trong ciphertext, `decipher.final()` ném lỗi `Unsupported state or unable to authenticate data`.
- **Chính sách Zero-Log & Che Mặt Nạ (Key Masking)**:
  - Hàm `mapped(row)` trong `accesstrade.ts` trả về `apiKeyMasked: key ? '••••' + key.slice(-4) : null`.
  - Kiểm tra API thực tế: `getSettings()` trả về `apiKeyMasked: "••••-hNC"`, `configured: true`. Khóa thô tuyệt đối không bao giờ được trả về qua HTTP response hay in ra console/logs.
  - Giao diện Admin (`AccessTradeConfigModal`): Khởi tạo form với chuỗi rỗng `""`, placeholder hiển thị `apiKeyMasked`. Khi lưu cấu hình không gửi lại key rỗng nếu không thay đổi, loại bỏ nguy cơ ghi đè hoặc lộ secret trong network payload.

### 1.2. Chống Tấn Công SSRF (`safeFetch`) — KẾT QUẢ: PASS
- **Triển khai an ninh trong `src/features/catalog/safe-fetch.ts`**:
  - Giao thức cho phép: Chỉ chấp nhận `http:` và `https:` (ném lỗi `"URL không hợp lệ"` với `javascript:`, `file:`, `data:`, `ftp:`, `gopher:`).
  - Độ dài URL: Khống chế tối đa 2048 ký tự.
  - Loại bỏ credentials trong URL (`url.username` và `url.password`).
  - Danh sách đen dải mạng nội bộ & đặc biệt (`blocked(ip)`):
    - Loopback: `127.0.0.0/8`, `0.0.0.0/8`.
    - Link-Local & AWS IMDS: `169.254.0.0/16` (chống truy cập trộm metadata IAM `169.254.169.254`).
    - Mạng nội bộ riêng tư (RFC1918): `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`.
    - Carrier-Grade NAT: `100.64.0.0/10`.
    - Benchmark & Multicast: `198.18.0.0/15`, `>= 224`.
    - IPv6: `::1`, `::`, link-local `fe80::/10`, unique-local `fc00::/7`, IPv4-mapped IPv6 `::ffff:`.
- **Chống tấn công DNS Rebinding (TOCTOU)**:
  - Khi gọi HTTP request, `safeFetch` ghi đè hàm lookup: `lookup: ((_host, options, cb) => cb(null, [address]))`.
  - Cơ chế này ghim cứng (pinning) địa chỉ IP đã được thẩm định an toàn, đảm bảo thư viện HTTP kết nối chính xác tới IP đó, triệt tiêu hoàn toàn kỹ thuật tấn công DNS Rebinding.
- **Bảo vệ chuyển hướng (Redirect Security)**:
  - Hỗ trợ tối đa 5 bước chuyển hướng (`hop < 5`).
  - Ở mỗi bước nhảy, địa chỉ đích mới đều được phân giải DNS và thẩm định lại toàn bộ qua `blocked(a.address)`.
- **Giới hạn tài nguyên**:
  - Khống chế dung lượng tải tối đa: 5MB (`5_000_000` bytes), tự động `req.destroy()` khi vượt ngưỡng.
  - Khống chế thời gian chờ (Timeout): 5.000 ms.
- **Kiểm thử thực tế**:
  - Thử nghiệm các mục tiêu tấn công: `http://127.0.0.1:3000`, `http://localhost`, `http://169.254.169.254/latest/meta-data/`, `http://[::1]`, `http://10.0.0.1/`, `http://172.17.0.1/`, `http://192.168.1.1/` -> Tất cả đều bị chặn triệt để với lỗi `"Địa chỉ mạng không được phép."`.

### 1.3. Kiểm Soát Quyền Truy Cập Admin (RBAC & CSRF) — KẾT QUẢ: PASS
- **Cơ chế chốt chặn tập trung (`guard(request)` trong `admin-api.ts`)**:
  - Được kích hoạt ở dòng đầu tiên của tất cả 8 endpoint API quản trị:
    1. `GET` & `PUT /api/admin/accesstrade/settings`
    2. `POST /api/admin/accesstrade/verify`
    3. `POST /api/admin/accesstrade/convert-links`
    4. `POST /api/admin/catalog-ai/trending`
    5. `POST /api/admin/catalog-ai/extract`
    6. `POST /api/admin/catalog-drafts/approve`
    7. `GET` & `POST /api/admin/catalog-drafts`
    8. `PUT`, `PATCH`, `DELETE /api/admin/catalog-drafts/[draftId]`
- **Kiểm tra RBAC (`requireCatalogAdmin`)**:
  - Xác thực phiên làm việc thông qua header/cookie và đối chiếu quyền hạn quản trị danh mục (`CATALOG_ADMIN`).
  - Thử nghiệm curl unauthenticated: Trả về chính xác mã `HTTP 401 Unauthorized` (`{"code":"UNAUTHORIZED","message":"Vui lòng đăng nhập."}`).
- **Kiểm tra chống CSRF (Same-Origin Guard)**:
  - Đối với tất cả request biến đổi trạng thái (`POST`, `PUT`, `DELETE`):
    - Trích xuất header `origin`.
    - Kiểm tra: `new URL(origin).host !== new URL(request.url).host`.
    - Khi phát hiện origin lạ (ví dụ từ trang web độc hại khác), request bị từ chối ngay với mã `HTTP 403 Forbidden` (`{"error":{"code":"FORBIDDEN","message":"Origin không hợp lệ."}}`).
- **Chống rò rỉ bộ đệm**:
  - Tất cả response trả về từ module admin đều gắn cờ `headers: { "Cache-Control": "no-store" }`.

### 1.4. An Toàn Tải Ảnh S3 & Chống Tấn Công File — KẾT QUẢ: PASS
- **Triển khai trong `mirrorCatalogImage` (`src/features/catalog/metadata-extractor.ts`)**:
  - Tải ảnh qua `safeFetch` an toàn với giới hạn 5MB.
  - Kiểm tra MIME Content-Type: Chỉ chấp nhận `image/jpeg`, `image/png`, `image/webp`.
  - Giải mã và kiểm tra cấu trúc nhị phân bằng thư viện Sharp:
    - Bật hạn chế điểm ảnh `limitInputPixels: 40_000_000` (ngăn chặn tấn công Decompression Bomb / Pixel Flood DoS).
    - Kiểm tra `metadata.width`, `metadata.height` và định dạng thực tế.
  - Tái mã hóa (Sanitization):
    - Toàn bộ ảnh được resize tối đa 600x600 và xuất lại định dạng chuẩn WebP (`quality: 78`). Quá trình này tẩy sạch hoàn toàn mã độc nhúng trong metadata EXIF, tệp lai Polyglot hoặc script giả ảnh.
  - Đặt tên file an toàn: Sinh UUID ngẫu nhiên duy nhất `${randomUUID()}.webp`, lưu trữ vào bucket S3 theo key chuẩn `catalog/images/${name}`. Không nhận tên file từ người dùng, loại bỏ 100% rủi ro Path Traversal.
  - Thu dọn tài nguyên khi lỗi: Khi tạo nháp thất bại, ảnh vừa tải lên S3 được xóa ngay lập tức qua `deleteUploadedObject` để tránh tích tụ rác và lãng phí dung lượng.

### 1.5. Chống Lỗ Hổng SQL Injection (SQLi) & Tính Toàn Vẹn Giao Dịch — KẾT QUẢ: PASS
- **Tham số hóa truy vấn (Parameterized Queries)**:
  - 100% các câu truy vấn trong `accesstrade.ts`, `drafts-repository.ts`, `ai-trend-engine.ts` sử dụng `request().input("@param", sql.Type, value)`.
  - Không tồn tại bất kỳ đoạn mã nối chuỗi trực tiếp (`string interpolation/concatenation`) nào trong câu lệnh SQL.
- **Khóa bi quan & Phòng chống Race Condition**:
  - Thao tác duyệt hàng loạt `approveDraft`:
    - Sử dụng giao dịch `sql.Transaction`.
    - Áp dụng gợi ý khóa SQL Server `WITH (UPDLOCK, HOLDLOCK)` trên bản ghi nháp để ngăn chặn hiện tượng double-approval khi có nhiều quản trị viên cùng thao tác cùng lúc.
    - Ràng buộc cơ sở dữ liệu `CREATE UNIQUE INDEX UX_CatalogGiftDrafts_approved ON dbo.CatalogGiftDrafts(approved_catalog_item_id) WHERE approved_catalog_item_id IS NOT NULL;` đảm bảo tính toàn vẹn 1-1 không thể bị phá vỡ.
  - Thao tác cập nhật `updateDraft`:
    - Áp dụng Optimistic Locking đối chiếu `updated_at=@updated` và `status<>'APPROVED'`, trả mã `409 Conflict` nếu bản ghi đã bị thay đổi trước đó.

---

## 2. Bằng Chứng Kiểm Thử Tự Động (Automated Security Tests)

Đã thiết lập và chạy bộ kiểm thử chuyên biệt `tests/unit/catalog-ai-security.test.ts` trực tiếp trên Node test runner của môi trường live:

```
✔ external URL validation rejects credentials, bad schemes, and excessive lengths (1.002176ms)
✔ safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6 (10.003857ms)
✔ AES-256-GCM encryption seals, authenticates, and detects tampering (1.180577ms)
✔ API key masking displays only last 4 characters with bullet prefix (0.39846ms)
✔ Admin guard enforces authentication and same-origin CSRF on state-changing requests (407.697343ms)

ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

---

## 3. Tổng Kết Nghiệm Thu Bảo Mật (Verdict)

| Hạng mục kiểm toán | Tiêu chuẩn đánh giá | Kết quả | Ghi chú |
| :--- | :--- | :---: | :--- |
| **1. Bí mật & Masking** | AES-256-GCM, DB `varbinary(4096)`, Key Masking `••••xxxx`, Zero-Log | **PASS** | Bảo vệ toàn vẹn token AccessTrade |
| **2. Phòng chống SSRF** | `safeFetch`, IP Blacklist, DNS Pinning, chặn IMDS/Loopback/IPv6 | **PASS** | Ngăn chặn triệt để mọi probe nội bộ |
| **3. Kiểm soát quyền & CSRF** | RBAC `requireCatalogAdmin`, Same-Origin check cho mutating requests | **PASS** | 401 unauthenticated, 403 CSRF mismatch |
| **4. An toàn S3 & XSS** | Sharp WebP sanitization, MIME sniff, pixel bomb guard, random UUID | **PASS** | Tẩy sạch EXIF, tệp rác tự động cleanup |
| **5. An toàn SQL & Giao dịch** | Parameterized queries, UPDLOCK/HOLDLOCK, Unique Filtered Index | **PASS** | Không có SQLi, chống double-approval |

**Kết luận**: Toàn bộ hệ sinh thái tính năng **CAT-02 (NHA-61..NHA-69)** đạt đầy đủ tiêu chuẩn an ninh mức cao nhất của Memoha và sẵn sàng cho việc đưa vào vận hành thực tế.

---

## 4. Phụ Lục Bổ Sung: Kiểm Toán Bản Vá NHA-73 (Commit `3368121`)
### Ngày kiểm toán: 2026-11-07 09:18 UTC

### 4.1. Rà soát CSRF Origin Check (`isAllowedMutationOrigin`) — PASS
- **Cơ chế hoạt động**:
  - `origin` được phân tích thành URL object chuẩn; từ chối mọi URL có scheme không phải http/https, chứa credentials (`username:password`), có `pathname !== '/'`, hoặc chứa `search`/`hash`.
  - Chặn đứng kỹ thuật tấn công chèn header (`header injection`): từ chối nếu `x-forwarded-host` chứa dấu phẩy `,`.
  - Đối chiếu danh sách `CATALOG_ALLOWED_HOSTS` và `BETTER_AUTH_URL` an toàn:
    - Kẻ tấn công gửi `Origin: https://evil.com` kèm header giả mạo `X-Forwarded-Host: evil.com` bị chặn 403 do `evil.com` không nằm trong danh sách host được cấp phép.
    - Kẻ tấn công gửi origin tiền tố subdomain giả (`https://memoha.giaiphapmktvn.id.vn.evil.com`) bị chặn 403 do so khớp hostname chính xác.
    - Chặn cổng lạ (`:8443`), `null` origin, và script scheme (`javascript:`/`data:`).
    - Cho phép hợp lệ domain thật qua reverse proxy Nginx (`https://memoha.giaiphapmktvn.id.vn` và `giaiphapmktvn.id.vn`) cũng như truy cập trực tiếp nội bộ `http://127.0.0.1:3000`.

### 4.2. Rà soát Chống SSRF & DoS (Shopee Short Link & Fallback Mirror) — PASS
- **Shopee link xử lý số (`slugTitle`)**:
  - Không thực hiện bất kỳ network call hay eval nào.
  - Sử dụng regex `/^\d+$/.test(clean)` và `segment.match(/\d{5,}/)` để trích xuất ID sản phẩm và gán nhãn an toàn, chống DoS và loại bỏ XSS payload.
- **Rút gọn link ngoại bộ (`resolveProductUrl`)**:
  - Kiểm tra `assertPublicUrl` trước khi gọi `safeFetch`.
  - Giới hạn tải 500KB và timeout 5s, chặn đứng mọi dải mạng nhạy cảm (Loopback, AWS IMDS, Private IP).
- **Mirror ảnh placeholder (`mirrorCatalogImage`)**:
  - Placeholder `https://images.unsplash.com/...` được truyền qua pipeline bảo mật chuẩn: `safeFetch` (5MB limit) -> Sharp pixel bomb protection (`limitInputPixels: 40_000_000`) -> WebP re-encoding -> S3 key UUID ngẫu nhiên.

### 4.3. Bằng chứng chạy lại bộ kiểm thử tự động (7/7 PASS)
```
✔ external URL validation rejects credentials, bad schemes, and excessive lengths (1.184964ms)
✔ safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6 (10.403109ms)
✔ AES-256-GCM encryption seals, authenticates, and detects tampering (1.230295ms)
✔ API key masking displays only last 4 characters with bullet prefix (0.172788ms)
✔ Admin guard enforces authentication and same-origin CSRF on state-changing requests (388.753806ms)
✔ CSRF origin accepts configured public host behind Nginx and rejects forged hosts (1.172799ms)
✔ numeric Shopee product path has a readable fallback title (0.630266ms)

ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
```
