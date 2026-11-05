# QA — Home, Relationship Groups, Events/Nav/Gifts & EVT-05 (Giai đoạn 5)

Thư mục này chứa kế hoạch và kết quả kiểm thử của QA/Tester cho hai ticket:

- `TASK-HOME-REDESIGN` — gate `HOME-05`
- `TASK-RELATIONSHIP-GROUPS` — gate `RELGRP-05`
- `TASK-EVENTS-NAV-GIFTS-CHECK` — gate `EVT-04`
- `TASK-EVENTS-GIFTS-IMPLEMENT` — gate `EVT-05`

## Tệp

| Tệp | Nội dung |
|---|---|
| `TEST-MATRIX-HOME-REDESIGN.md` | 38 AC + 45 ca bổ sung + runtime HOME-05 + retest 39/39 PASS (mục 8) |
| `TEST-MATRIX-RELATIONSHIP-GROUPS.md` | 24 AC + 52 ca bổ sung + runtime RELGRP-05 (mục 8) + **retest 46/49 PASS, sign-off (mục 9)** |
| `ac-traceability.csv` | 62 AC → test ID → trạng thái → evidence (62/62 PASS) |
| `home-redesign.spec.ts` | 36 test Playwright UI phủ AC Home |
| `home-api.spec.ts` | 3 test API thật: 401, timeline count + tenant, Warmth |
| `relationship-groups.spec.ts` | 49 test: 24 AC Người Thương + API/security/boundary/export-delete/regression Warmth |
| `events-nav-gifts.spec.ts` | 16 luồng EVT: tab điều hướng desktop/mobile, `/events`, quà–sự kiện–người nhận, prefill Home/Người Thương, privacy, empty/error, nhắc lịch, tenant |
| `REPORT-EVENTS-NAV-GIFTS.md` | Báo cáo EVT-04: 10 PASS / 6 FAIL, defect EVT-D-01…06, mục chưa thực thi, ảnh hưởng Home AC-02.5/02.6 |
| `REPORT-EVENTS-UX-TYPES-EVT06.md` | Báo cáo EVT-06: ledger V013, 30 AC, defect EVT6-D-01…03, blocker Gmail |
| `REPORT-EVENTS-GIFTS-EVT05.md` | Báo cáo EVT-05: 35 AC → 25 PASS / 10 FAIL, 36 test → 25/11, defect EVT-D-07…15, migration V012, chưa sign-off |
| `playwright.qa.config.ts` | Config QA, `PERF_BASE_URL`, timezone `Asia/Ho_Chi_Minh`, `workers: 1` |
| `artifacts/` | Report JSON + log (`home-rerun4.log`, `relgroups-retest-final.log`, `relgroups-supp.log`, …) |

## Trạng thái hiện tại (01/11/2026 23:20, sau bản sửa R-D-01…R-D-05)

| Hạng mục | Kết quả |
|---|---|
| Tổng AC trace | 62/62 (100%); **60 PASS + 2 PASS có điều kiện (mock)** |
| Home — AC PASS / FAIL | **38 / 0** |
| Home — Playwright | 39/39 PASS (`home-rerun4.log`, 43,3 s) |
| Relationship — AC PASS / FAIL | **24 / 0** |
| Relationship — Playwright | 49 test: **46 PASS / 3 FAIL** (1,6 phút) |
| Relationship — DB tests | `relationships` + `interactions` 7/7 PASS |
| Typecheck / build | `tsc --noEmit` exit 0; `npm run build` PASS |
| `npm run test` | 6 fail **toàn bộ do Mailpit** (`127.0.0.1:8025` không chạy) |
| DB hồi quy (relationships + interactions + account-export) | **10/10 PASS** |
| Sign-off Home | **ĐẠT** |
| Sign-off Relationship | **ĐẠT** (24/24 AC), follow-up 1 Medium + 2 Low |
| EVT-04 (sự kiện/nav/quà) | **FAIL** — 10 PASS / 6 FAIL, 3 High mở; chưa sign-off |
| EVT-05 (spec 35 AC + V012) | **PASS** — 35/35 AC, 39/39 test; sign-off |
| EVT-06 (spec 30 AC + V013) | **PASS** — 30/30 AC; 33/33 test (dev + QA stub), 32/32 test (production build `GE_FZHdh9EM8uBxZkDY7C`, trừ AC-09.2); EVT-05 regression 39/39; sign-off 02/11. Gmail chỉ kiểm bằng stub, production cần `MAIL_SENDER_ENCRYPTION_KEY` thật |

## Defect còn mở (không chặn AC)

Không còn defect mở trong phạm vi HOME/RELGRP. Ba follow-up đã đóng sau retest 02/11: R-D-07 (export có `relationshipGroups` JSON + CSV), R-D-06 (race → 409 `GROUP_NAME_EXISTS`, không lộ SQL), R-D-05b (copy AC-06.2 đúng literal).

EVT-06: EVT6-D-01 (reminder resync), EVT6-D-02 (focus restoration), EVT6-D-03 (nhãn Gmail) đã đóng sau retest; không còn defect mở. AC-09.2 chỉ PASS trên dev + QA mail stub; production cần `MAIL_SENDER_ENCRYPTION_KEY` thật.

**Lưu ý Home AC-02.5/02.6**: chỉ PASS với mock `/api/gifts` có `eventId`; dữ liệu thật vẫn FAIL (EVT-D-01), xem `REPORT-EVENTS-NAV-GIFTS.md` và `TEST-MATRIX-HOME-REDESIGN.md` mục 10.

Đã đóng: R-D-01 (collation, High), R-D-02 (pane theo filter), R-D-03 (skeleton cột phải), R-D-04 (Warmth `systemCode`), R-D-05a (message trùng tên), D-01…D-07 (Home).

## Chưa thực thi (cần môi trường riêng)

- `R-MIG-01…07`: cần snapshot DB trước V011 + chạy migration trên bản sao.
- `R-REG-03/04/05`: gift recommendation theo `systemCode`, dropdown nhóm ở `/gifts`, `/events/new` (cần fixture catalog + consent).
- `R-A11Y-01/02/04`: focus trap, screen-reader announcement, contrast/reduced-motion (cần axe/manual).
- Một số ca biên/bảo mật còn lại: `R-SEC-03`, `R-BND-03/05/07`, `R-PRV-03/04`, `R-RWD-01`.


## EVT-07 (SPEC-EVENTS-FOLLOWUP, 26 AC)

```powershell
# build production đang chạy (không đụng :3000 của PO)
$env:PERF_BASE_URL="http://localhost:3100"
npx playwright test -c tests/qa/playwright.evt7.config.ts --reporter=line          # 27 PASS / 1 FAIL
npx playwright test -c tests/qa/playwright.qa.config.ts tests/qa/events-nav-gifts.spec.ts --reporter=line   # 39/39
npx playwright test -c tests/qa/playwright.qa.config.ts tests/qa/events-ux-types.spec.ts --reporter=line    # 32/34 (D-16 + AC-09.2 cần stub)
node --env-file=.env.local --experimental-strip-types tests/qa/evt07-ledger-verify.ts
node --env-file=.env.local --experimental-strip-types tests/qa/evt07-v014-verify.ts
```

Kết quả: 24/26 AC PASS, 0 Critical/High, 2 Medium (EVT7-D-16 list/filter sau lưu, EVT7-D-17 Escape đóng drawer).
Báo cáo: `REPORT-EVENTS-FOLLOWUP-QA.md`, trace: `evt07-ac-traceability.csv`.
Fixture EVT-05/EVT-06 đã cập nhật theo thiết kế EVT-07 (seed 5 loại dịp cho user mới, mặc định lọc MONTH, picker thay pill).

## Lệnh chạy

```powershell
npx tsc --noEmit
npm run build
npx playwright test --config tests/qa/playwright.qa.config.ts home- --reporter=line
npx playwright test --config tests/qa/playwright.qa.config.ts relationship-groups --reporter=line
node --env-file-if-exists=.env.local --import tsx --test tests/db/relationships.test.ts tests/db/interactions.test.ts
npm run test        # cần Mailpit 127.0.0.1:8025 để đủ 100%
```

> Mọi kết quả PASS đều có log/report/response thực tế. Test seed dữ liệu vào SQL Server local và xóa sau khi chạy; không sửa implementation, không commit/push.
