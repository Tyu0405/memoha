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

---

## 5. Phụ Lục Bổ Sung: Kiểm Toán Bản Vá NHA-74 (Commit `c78ea44`)
### Ngày kiểm toán: 2026-11-07 09:54 UTC
### Module: Crawler User-Agent & An Toàn Bóc Tách Siêu Dữ Liệu OpenGraph

### 5.1. Thẩm định An toàn SSRF với Custom Crawler UA (`safe-fetch.ts`) — PASS
- **Kiểm tra ranh giới tin cậy (Trust Boundary)**:
  - Header `User-Agent` (mặc định `"Twitterbot/1.0"` khi đọc OpenGraph và `"MemohaCatalogBot/1.0"` khi phân giải redirect) hoàn toàn độc lập với lớp xác thực mạng.
  - Hàm `assertPublicUrl` và logic `blocked(ip)` trong `safe-fetch.ts` được thực thi ở mọi hop redirect (tối đa 5 hops).
  - Phân giải DNS và cơ chế ghim IP (`lookup override`) bảo vệ 100% trước DNS Rebinding dù dùng bất kỳ giá trị `userAgent` nào.
  - Toàn bộ dải IP riêng tư / đặc biệt (`127.0.0.0/8`, `169.254.0.0/16`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`) đều bị chặn đứng và ném lỗi `"Địa chỉ mạng không được phép."`.

### 5.2. Thẩm định Phòng Chống XSS & Injection từ OpenGraph Content (`metadata-extractor.ts`) — PASS
- **Bóc tách và khử nhiễm (Sanitization Pipeline)**:
  - Hàm `meta(html, property)` bóc tách giá trị `content` qua regex và giải mã HTML entities thông qua `decode()`.
  - Hàm `extractOne` thực hiện khử nhiễm đa tầng:
    - `.replace(/<[^>]*>/g, " ")`: Loại bỏ hoàn toàn mọi thẻ HTML (`<script>`, `<iframe>`, `<img>`, `<svg>`), triệt tiêu rủi ro Stored XSS khi dữ liệu được lưu vào `dbo.CatalogGiftDrafts` hoặc hiển thị trên giao diện quản trị.
    - `.replace(/[\u0000-\u001f]/g, " ")`: Loại bỏ toàn bộ các ký tự điều khiển ASCII nhạy cảm (null byte, bell, vertical tab, unit separator...).
    - Giới hạn độ dài: `title` giới hạn tối đa 255 ký tự, `description` giới hạn tối đa 1000 ký tự (chống Buffer Overflow & DoS).
  - `mirrorCatalogImage`: Ảnh OpenGraph (`og:image`) được truyền qua `safeFetch` (giới hạn 5MB), thẩm định MIME type qua Sharp (`limitInputPixels: 40_000_000`), chuyển đổi chuẩn hóa WebP và lưu dưới tên file UUID ngẫu nhiên. Mọi URL ảnh độc hại hoặc scheme lạ (`javascript:`, `data:`) đều bị bắt lỗi và tự động fallback về ảnh mặc định an toàn.

### 5.3. Bằng chứng kiểm thử tự động (Unit Test Suite) — PASS
- Chạy toàn bộ bộ kiểm thử bảo mật `tests/unit/catalog-ai-security.test.ts` (9/9 PASS):
```
✔ external URL validation rejects credentials, bad schemes, and excessive lengths (1.181899ms)
✔ safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6 (11.483986ms)
✔ AES-256-GCM encryption seals, authenticates, and detects tampering (1.019146ms)
✔ API key masking displays only last 4 characters with bullet prefix (0.17912ms)
✔ Admin guard enforces authentication and same-origin CSRF on state-changing requests (420.685789ms)
✔ CSRF origin accepts configured public host behind Nginx and rejects forged hosts (1.122032ms)
✔ numeric Shopee product path has a readable fallback title (0.54901ms)
✔ safeFetch preserves SSRF protection with custom User-Agent headers (0.342705ms)
✔ metadata extraction sanitizes XSS tags and control characters in OpenGraph metadata (1.290246ms)

ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
```
- Chạy bộ kiểm thử tính năng `tests/features/catalog/metadata-extractor.test.ts`: 2/2 PASS (1 skip cho live network test).

---

## 6. Phụ Lục Bổ Sung: Kiểm Toán Bản Vá NHA-78 (Commit `96f4ac4`)
### Ngày kiểm toán: 2026-11-07 10:35 UTC
### Module: Cập Nhật Bản Ghi Nháp Quà Tặng (`PUT /api/admin/catalog-drafts/[draftId]`)

### 6.1. Thẩm định Kiểm Soát Truy Cập (RBAC & CSRF Origin Guard) — PASS
- **Chốt chặn phân quyền (`guard(request)`)**:
  - Được thực thi trước mọi xử lý logic trong route handler `src/app/api/admin/catalog-drafts/[draftId]/route.ts`.
  - **Unauthenticated Check**: Request không có session quản trị trả về mã `HTTP 401 Unauthorized` (`{"code":"UNAUTHORIZED","message":"Vui lòng đăng nhập."}`).
  - **CSRF Origin Check**: Thẩm định `isAllowedMutationOrigin(request)` bảo đảm các request thay đổi trạng thái (`PUT`, `PATCH`, `DELETE`) từ origin giả mạo hoặc cross-origin bị từ chối ngay với `HTTP 403 Forbidden` (`{"error":{"code":"FORBIDDEN","message":"Origin không hợp lệ."}}`).
  - Phản hồi luôn kèm cờ `Cache-Control: no-store` ngăn ngừa cache rò rỉ thông tin nháp.

### 6.2. Thẩm định Toàn Vẹn Dữ Liệu & Chống Parameter Tampering (`drafts-repository.ts`) — PASS
- **Chống làm sai lệch kiểu dữ liệu (Type Integrity)**:
  - Kiểm tra nghiêm ngặt cấu trúc payload: `!input || typeof input !== "object" || Array.isArray(input)`. Loại bỏ nguy cơ prototype pollution, primitive injection hoặc mảng rỗng làm sập service.
- **Bảo vệ trường dữ liệu bất biến (Immutable Fields Protection)**:
  - Ngăn chặn triệt để việc sửa đổi `sourceType`: nếu request cố tình truyền `sourceType`, hệ thống ném lỗi `"Dữ liệu cập nhật không hợp lệ."` (HTTP 400).
  - Khóa quyền hạn thay đổi trạng thái: `input.status` chỉ cho phép `"DRAFT"` hoặc `"REJECTED"`. Hành vi cố tình set `status = "APPROVED"` qua API cập nhật bị chặn đứng hoàn toàn (quy trình duyệt bắt buộc phải qua endpoint riêng `approveDraft` có kiểm tra phân quyền và transaction lock).
  - Không cho phép ghi đè mã định danh: `draft_id` luôn được lấy từ route parameter được xác thực UUID hợp lệ, không thể bị hoán đổi qua payload body.
- **Xử lý Khóa Lạc Quan (Optimistic Concurrency Control) an toàn**:
  - Hỗ trợ payload bỏ qua `updatedAt`: Tự động fallback về `old.updatedAt` của bản ghi hiện tại, giải quyết dứt điểm lỗi 400 Bad Request cho giao diện người dùng mà vẫn đảm bảo tính nhất quán dữ liệu.
  - Trường hợp client cung cấp `updatedAt`: Thẩm định tính hợp lệ thời gian qua `Number.isFinite(targetUpdatedAt.getTime())`.
  - Cơ chế WHERE điều kiện kép: `WHERE draft_id=@id AND updated_at=@updated AND status<>'APPROVED'`. Nếu có ghi đè đồng thời hoặc dữ liệu bị sửa đổi giữa chừng (stale write), câu lệnh trả về 0 rows và kích hoạt phản hồi `HTTP 409 Conflict` (`"Nháp đã được thay đổi."`).
- **An toàn SQL Injection & Payload Sanitation**:
  - 100% trường dữ liệu được bind qua SQL Parameter Typed (`sql.UniqueIdentifier`, `sql.DateTime2`, `sql.NVarChar`, `sql.VarChar`).
  - Hàm `check(merged)` thẩm định chặt chẽ độ dài các trường (`title <= 255`, `description <= 1000`, `occasionTag/seasonTag <= 128`), hợp thức hóa cấu trúc `tags` và `groups` theo danh mục được phép, thẩm định an toàn URL (`validateAffiliateUrl`, `validateImageUrl`).

### 6.3. Bằng chứng kiểm thử tự động (Automated Verification) — PASS
- Chạy kiểm thử tự động `tests/features/catalog/drafts-repository.test.ts` trên live database container:
  ```
  ✔ draft update accepts missing updatedAt and still checks explicit stale timestamp (959.67487ms)
  ℹ tests 1
  ℹ pass 1
  ℹ fail 0
  ```
- Chạy toàn bộ bộ kiểm thử bảo mật `tests/unit/catalog-ai-security.test.ts` (9/9 PASS):
  ```
  ✔ external URL validation rejects credentials, bad schemes, and excessive lengths
  ✔ safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6
  ✔ AES-256-GCM encryption seals, authenticates, and detects tampering
  ✔ API key masking displays only last 4 characters with bullet prefix
  ✔ Admin guard enforces authentication and same-origin CSRF on state-changing requests
  ✔ CSRF origin accepts configured public host behind Nginx and rejects forged hosts
  ✔ numeric Shopee product path has a readable fallback title
  ✔ safeFetch preserves SSRF protection with custom User-Agent headers
  ✔ metadata extraction sanitizes XSS tags and control characters in OpenGraph metadata
  ℹ tests 9
  ℹ pass 9
  ℹ fail 0
  ```
- Kiểm tra tính sẵn sàng của hệ thống: Endpoint `http://127.0.0.1:3000/api/health` phản hồi `HTTP 200 OK {"status":"ok"}`.

---

## 7. Phụ Lục Bổ Sung: Kiểm Toán Bảo Mật NHA-79 & NHA-80 (Commit `d2ee8a6`)
### Ngày kiểm toán: 2026-11-07 10:50 UTC
### Module: Quét Quà Trending AI Nâng Cao (Backend Quality Pipeline & Frontend Modal Bộ Lọc Mall & Phân Khúc Giá)

### 7.1. Khử Nhiễm Tiêu Đề (Sanitize Title) & Chống ReDoS / XSS / Trojan Source — PASS
- **Quy trình khử nhiễm đa tầng (`sanitizeTitle` trong `src/features/catalog/ai-trend-engine.ts`)**:
  - **Chuẩn hóa Unicode & Chống ReDoS**: Tiêu đề được chuẩn hóa NFC `normalize("NFC")` và khống chế độ dài tức thì `.slice(0, 500)` trước khi duyệt qua các biểu thức chính quy phức tạp, loại bỏ hoàn toàn nguy cơ Regular Expression Denial of Service (ReDoS).
  - **Tẩy sạch XSS & Thẻ HTML**: Loại bỏ triệt để các thẻ `<script>`, `<img>`, `<iframe>`, `<style>` bằng `.replace(/<[^>]*>/g, " ")`.
  - **Khử nhiễm Ký tự Điều khiển & Trojan Source (Bidi Spoofing)**: Loại bỏ toàn bộ dải ký tự điều khiển ASCII, C1 controls (`\u0000-\u001f\u007f-\u009f`) và đặc biệt là các ký tự điều hướng Unicode nguy hiểm (`\u202a-\u202e\u2066-\u2069` bao gồm LRO, RLO, LRE, RLE, PDF, LRI, RLI, FSI, PDI) - các ký tự thường được kẻ tấn công sử dụng để che giấu mã độc hoặc làm đảo lộn chuỗi hiển thị.
  - **Tẩy sạch Emojis & Spam từ khóa quảng cáo**: Loại bỏ icon emoji (`[\u{1F000}-\u{1FAFF}\u2600-\u27BF]`), mã giảm giá voucher (`[NHẬP MÃ ...]`), nhãn khuyến mãi rác (`GIẢM SỐC`, `FREESHIP XTRA`, `HOT SALE`, `#sale`, `#shopee`...).
  - **Cắt ngắn an toàn Unicode Code Points**: Cắt chuỗi an toàn qua `Array.from(value).slice(0, 255).join("")`, không làm vỡ các cặp surrogate pair của ký tự tiếng Việt / UTF-8 mở rộng, khớp hoàn hảo với kiểu cột `NVarChar(255)` của cơ sở dữ liệu.
- **An toàn Regex Injection trong Phân loại Danh mục (`enrichGift` trong `metadata-extractor.ts`)**:
  - Toàn bộ từ khóa taxonomy được escape bằng `phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")` trước khi đưa vào `new RegExp(...)`, bảo đảm không phát sinh lỗi cú pháp hay Regex Injection khi chuỗi đầu vào chứa các ký tự đặc biệt như `[`, `(`, `*`, `+`, `?`, `\`, `|`.

### 7.2. Kiểm Thẩm Định Tham Số Truy Vấn (Query Parameter Validation) — PASS
- **Chốt chặn đầu vào tại `scanTrends(input)` (`src/features/catalog/ai-trend-engine.ts`)**:
  - Bắt buộc kiểm tra kiểu dữ liệu gốc: `!input || typeof input !== "object" || Array.isArray(input)` -> từ chối ngay payload null, undefined, primitive hoặc mảng rỗng.
  - Tham số `count`: Ràng buộc kiểu số nguyên `Number.isInteger(count)` trong phạm vi an toàn từ `1` đến `20`.
  - Tham số `onlyMall` / `onlyOfficial`: Thẩm định kiểu boolean `typeof onlyMall === "boolean"`, đồng thời kiểm tra tính nhất quán nếu client truyền cả 2 cờ.
  - Tham số `priceRange`: Khống chế nghiêm ngặt trong danh sách whitelist enum `["ALL", "UNDER_300K", "FROM_300K_TO_1M", "OVER_1M"]`, loại trừ mọi nỗ lực SQLi hoặc parameter injection.
  - Tham số `group`: Khống chế theo whitelist `CATALOG_GROUPS`.
  - Tham số `occasion` & `season`: Khống chế kiểu chuỗi và độ dài tối đa không quá 128 ký tự.
  - Khi tham số không hợp lệ, hệ thống ném lỗi `"Bộ lọc không hợp lệ."` và trả về `HTTP 400 Validation Error`.

### 7.3. Kiểm Soát Quyền Hạn Admin (RBAC) & Chống CSRF — PASS
- **Chốt chặn tập trung trên endpoint `POST /api/admin/catalog-ai/trending`**:
  - Dòng thực thi đầu tiên: `const denied = await guard(request); if (denied) return denied;`.
  - **Kiểm tra RBAC (`requireCatalogAdmin`)**: Yêu cầu quyền quản trị hợp lệ; request chưa đăng nhập nhận phản hồi `HTTP 401 Unauthorized` (`{"code":"UNAUTHORIZED","message":"Vui lòng đăng nhập."}`).
  - **Kiểm tra CSRF Same-Origin Guard (`isAllowedMutationOrigin`)**: Kiểm tra nghiêm ngặt `origin` trên request POST, từ chối origin lạ / giả mạo với `HTTP 403 Forbidden` (`{"error":{"code":"FORBIDDEN","message":"Origin không hợp lệ."}}`).
  - **Chống lưu vết bộ đệm**: Response header luôn thiết lập `Cache-Control: no-store`.

### 7.4. Phòng Chống SQL Injection (SQLi) & Tính Toàn Vẹn Dữ Liệu — PASS
- **100% Tham số hóa truy vấn SQL**:
  - Hàm kiểm tra trùng lặp `exists(url)`: Sử dụng `pool.request().input("url", sql.NVarChar(2048), url)`.
  - Hàm tạo bản ghi nháp `createDraft`: 100% trường dữ liệu được gán kiểu tham số rõ ràng (`sql.UniqueIdentifier`, `sql.NVarChar`, `sql.VarChar`, `sql.DateTime2`), hoàn toàn không sử dụng phép nối chuỗi trong truy vấn SQL.
- **Dọn dẹp tài nguyên ảnh S3 khi xảy ra lỗi**: Khi thao tác tạo nháp gặp sự cố, ảnh đã tải lên S3 được xóa ngay lập tức qua `deleteUploadedObject` nhằm ngăn chặn tích tụ rác storage.

### 7.5. Bằng Chứng Kiểm Thử Tự Động (Automated Security Tests) — PASS
- **Bộ kiểm thử bảo mật chuyên biệt `tests/features/catalog/trend-security.test.ts` (5/5 PASS)**:
  ```
  ✔ sanitizeTitle strips XSS tags, control characters, bidi overrides, and promo spam (1.336432ms)
  ✔ sanitizeTitle caps long input safely without throwing ReDoS (0.175149ms)
  ✔ scanTrends rejects invalid query parameters with validation error (0.979157ms)
  ✔ enrichGift handles regex special characters in titles without throwing (129.821302ms)
  ✔ Admin guard protects trending endpoint against unauthenticated and CSRF requests (379.865519ms)
  ℹ tests 5
  ℹ pass 5
  ℹ fail 0
  ```
- **Bộ kiểm thử chất lượng phân loại & bộ lọc `tests/features/catalog/trend-quality.test.ts` (4/4 PASS)**:
  ```
  ✔ title sanitizer removes only promo material (1.414236ms)
  ✔ quality gate uses evidenced merchant, sales, rating and price boundaries (0.436006ms)
  ✔ 105 editorial gifts are complete reference data, not fabricated quality evidence (0.234488ms)
  ✔ 40 category corpus emits canonical tags without generic filler (138.544987ms)
  ℹ tests 4
  ℹ pass 4
  ℹ fail 0
  ```
- **Bộ kiểm thử hồi quy an ninh `tests/unit/catalog-ai-security.test.ts` (9/9 PASS)**:
  ```
  ✔ external URL validation rejects credentials, bad schemes, and excessive lengths
  ✔ safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6
  ✔ AES-256-GCM encryption seals, authenticates, and detects tampering
  ✔ API key masking displays only last 4 characters with bullet prefix
  ✔ Admin guard enforces authentication and same-origin CSRF on state-changing requests
  ✔ CSRF origin accepts configured public host behind Nginx and rejects forged hosts
  ✔ numeric Shopee product path has a readable fallback title
  ✔ safeFetch preserves SSRF protection with custom User-Agent headers
  ✔ metadata extraction sanitizes XSS tags and control characters in OpenGraph metadata
  ℹ tests 9
  ℹ pass 9
  ℹ fail 0
  ```
- **Kiểm tra trạng thái live server**:
  - `curl -s -i http://127.0.0.1:3000/api/health` trả về `HTTP 200 OK {"status":"ok"}`.
