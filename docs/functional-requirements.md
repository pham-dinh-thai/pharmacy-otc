# Yêu cầu chức năng

## 1. Quy ước

- Mỗi yêu cầu có mã `FR-<MODULE>-<số>`.
- Trạng thái: ✅ đã có · 🟡 một phần · ⬜ kế hoạch · ❌ không làm.
- API prefix: `/api`.
- Các endpoint nghiệp vụ đều yêu cầu `Authorization: Bearer <accessToken>`
  và permission tương ứng, trừ đăng ký/đăng nhập/refresh/quên mật khẩu.
- Endpoint công khai có rate limit riêng theo email; xem
  [password-reset.md](password-reset.md).

## 2. Tổng quan module

| Module | Trạng thái | Ghi chú |
|---|---|---|
| Authentication | ✅ | Đăng ký/đăng nhập/refresh/logout, đổi mật khẩu và reset qua OTP |
| Authorization (RBAC) | ✅ | Role, permission, super admin |
| Users | 🟡 | Tạo kèm account, đổi email, gán/bỏ role qua nhân viên; vô hiệu hoá/khôi phục account theo vòng đời nhân viên/khách hàng; thiếu list/detail |
| Customers | ✅ | Tự tạo khi đăng ký; admin tạo/list/detail/sửa/xoá mềm/khôi phục, liên hệ giao hàng; xoá/khôi phục đồng bộ trạng thái tài khoản đăng nhập |
| Products | ✅ | Tạo/sửa/xoá mềm/khôi phục; SKU, đơn vị, mô tả, ảnh, cảnh báo; N-N với danh mục. Hạn dùng nằm ở lô/phiếu nhập |
| Categories | ✅ | Tạo/sửa/xoá mềm/khôi phục, slug tự sinh, liên kết N-N với sản phẩm |
| Suppliers | ✅ | Tạo/list/sửa/xoá/khôi phục |
| Goods receipts | ✅ | Tạo/list/detail/xác nhận/huỷ; UI phiếu nhập đầy đủ |
| Inventories | ✅ | Xem tồn tổng hợp, danh sách/chi tiết lô, xuất và kiểm kê theo lô |
| Orders | 🟡 | Tạo đơn từ checkout + trừ kho FEFO; khách xem/lọc/huỷ/mua lại đơn; quản trị xử lý đơn tại `/order-processing` |
| Expenses | ✅ | Tạo/list/detail/sửa lúc `pending`/duyệt/chi/huỷ; UI `/expenses` |
| Audit logs | ✅ | List/filter + detail, UI `/audit-logs` |
| Notifications | ✅ | Gửi email reset qua Resend, lưu và tra cứu lịch sử thông báo, UI `/notifications` |
| Payments | 🟡 | Tạo payment, IPN SePay, tra cứu giao dịch; UI `/payments` |
| Ledger | ⬜ | Chỉ có tài liệu thiết kế |

## 3. Authentication

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-AUTH-01 | Đăng ký bằng email/mật khẩu, tạo `user` + `account` + `customer` trong một transaction | ✅ |
| FR-AUTH-02 | Đăng nhập, trả access token (JWT) và set refresh token vào cookie `httpOnly` | ✅ |
| FR-AUTH-03 | Làm mới access token bằng refresh token trong cookie | ✅ |
| FR-AUTH-04 | Đăng xuất, thu hồi refresh token | ✅ |
| FR-AUTH-05 | Giới hạn số lần đăng nhập sai/rate limit | 🟡 có rate limit theo email; chưa đếm riêng lần sai |
| FR-AUTH-06 | Quên/đổi mật khẩu qua email | ✅ OTP 5 phút, dùng 1 lần; UI `/forgot-password` → `/forgot-password/verify`; xem [password-reset.md](password-reset.md) |
| FR-AUTH-07 | Ghi audit cho đăng ký/đăng nhập/đổi mật khẩu | ✅ |

**Quy tắc**

- Mật khẩu hash Argon2id, không lưu plaintext.
- Email unique, không phân biệt hoa/thường ở tầng kiểm tra.
- Refresh token lưu Redis, TTL 7 ngày; access token 15 phút (cấu hình qua env). Refresh access token không xoay vòng refresh token, để các request prefetch đồng thời không làm nhau bị đăng xuất; token chỉ bị thu hồi khi logout, đổi mật khẩu hoặc hết hạn.
- Cookie `sameSite=strict`, `path=/api/authentication/refresh`,
  `secure` khi `NODE_ENV=production`.

**Phạm vi đã làm (quên mật khẩu):** `POST /api/authentication/password/reset`
gửi OTP 6 chữ số (TTL 5 phút trong Redis) qua `PasswordResetNotifyCommand`;
`POST /api/authentication/password/reset/verify` đối chiếu OTP ngay trong
`ResetPasswordHandler`, đổi mật khẩu + ghi audit trong một transaction rồi thu
hồi refresh token và xoá OTP. Endpoint cũ `/password/forgot` đã bị xoá. Chi
tiết: [password-reset.md](password-reset.md).

### Notifications (phục vụ reset mật khẩu)

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-NOT-01 | Gửi email qua provider (Resend) | ✅ |
| FR-NOT-02 | Lưu lịch sử thông báo vào bảng `notifications` | ✅ |
| FR-NOT-03 | Danh sách/tìm kiếm thông báo theo kênh, người nhận, tiêu đề và thời gian | ✅ `GET /notifications`, UI `/notifications` |
| FR-NOT-04 | Xem chi tiết nội dung thông báo đã gửi | ✅ `GET /notifications/:id`, UI `/notifications/[id]` |

## 4. Authorization (RBAC)

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-RBAC-01 | Tạo role với danh sách permission | ✅ |
| FR-RBAC-02 | Xem danh sách/chi tiết role | ✅ |
| FR-RBAC-03 | Đổi tên role | ✅ |
| FR-RBAC-04 | Cấp/thu permission cho role | ✅ |
| FR-RBAC-05 | Đặt/bỏ cờ Super Admin | ✅ |
| FR-RBAC-06 | Chặn endpoint theo permission | ✅ |
| FR-RBAC-07 | Seed role mặc định (quản trị, kho, kế toán…) | ✅ Migration `20261204000000_seed_default_roles`: Quản trị viên, Dược sĩ, Nhân viên kho, Kế toán, Nhân viên bán hàng |
| FR-RBAC-08 | Phân trang và lọc danh sách role (tên, Super Admin, trạng thái xoá mềm), chọn 10/20/50 bản ghi mỗi trang | ✅ |

**Quy tắc**

- Permission hợp lệ theo catalog; permission lạ bị từ chối.
- Không cho trùng permission trong một role.
- Super Admin bỏ qua kiểm tra permission.
- Xoá role đang được gán cho user: chưa hỗ trợ (chưa có endpoint xoá role).

## 5. Users

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-USER-01 | Quản trị tạo người dùng nội bộ (họ tên, email) | ✅ `POST /users`; tạo nhân viên qua `POST /employees` |
| FR-USER-02 | Đổi email người dùng | ✅ |
| FR-USER-03 | Gán role cho người dùng | ✅ `POST /employees/:id/roles` (employee-centric) và `POST /users/:id/roles` |
| FR-USER-04 | Bỏ role khỏi người dùng | ✅ `DELETE /employees/:id/roles/:roleId` và `DELETE /users/:id/roles/:roleId` |
| FR-USER-05 | Danh sách/chi tiết người dùng | ⬜ (có permission `users:read`; hồ sơ hiển thị qua nhân viên) |
| FR-USER-06 | Vô hiệu hoá/xoá người dùng | ✅ nghỉ việc nhân viên vô hiệu hoá tài khoản; xoá khách hàng vô hiệu hoá tài khoản, khôi phục khách hàng kích hoạt lại tài khoản |
| FR-USER-07 | Cấp tài khoản/mật khẩu ban đầu hoặc lời mời | ✅ tạo nhân viên/khách hàng tạo kèm account, mật khẩu ban đầu và `mustChangePassword`; `POST /users` thô vẫn chỉ tạo user |
| FR-HR-01 | Phân trang và lọc danh sách phòng ban (tên, trạng thái xoá mềm), chọn 10/20/50 bản ghi mỗi trang | ✅ |
| FR-HR-02 | Phân trang và lọc danh sách nhân viên (tên/email, phòng ban, chức danh, trạng thái), chọn 10/20/50 bản ghi mỗi trang | ✅ |

**Lọc danh sách HR:** `deleted=all|false|true` với mặc định `all` để vẫn thấy bản ghi đã vô hiệu hoá và nút khôi phục. Nhân viên nhận thêm `departmentId`, `position`, `status`; role nhận thêm `isSuperAdmin=all|true|false`. Mọi filter được giữ cùng `page`/`limit` trên link phân trang và `returnTo` sau thao tác.

**Ghi chú:** `POST /users` chỉ tạo user thô, chưa có account/mật khẩu. Luồng
được dùng thực tế là `POST /employees` hoặc tạo khách hàng: tạo user, account
với mật khẩu ban đầu và `mustChangePassword = true`. Vai trò ban đầu của nhân
viên được truyền qua `roleIds`; thay đổi sau đó dùng endpoint riêng
`POST /employees/:id/roles` / `DELETE /employees/:id/roles/:roleId`, không gộp
vào `PATCH /employees/:id`. Gán role (kể cả role ban đầu) yêu cầu thêm quyền
`users:update`; danh sách role để chọn lấy từ `GET /employees/roles` và chỉ
gồm role chưa bị xoá mềm.

## 6. Customers

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-CUST-01 | Tự tạo hồ sơ khách khi đăng ký | ✅ |
| FR-CUST-02 | Hồ sơ: họ tên, SĐT, ngày sinh, giới tính | ✅ |
| FR-CUST-03 | Sổ địa chỉ giao hàng (nhiều địa chỉ, mặc định) | ✅ khách tự thêm/sửa/xoá nhiều SĐT và địa chỉ tại `/account`, chọn một số/địa chỉ mặc định |
| FR-CUST-04 | Khách tự xem/sửa hồ sơ | ⬜ |
| FR-CUST-05 | Quản trị xem/tìm khách hàng | ✅ |
| FR-CUST-06 | Guest checkout | ⬜ |
| FR-CUST-07 | Ghi audit thay đổi hồ sơ | ✅ tạo/cập nhật/xoá mềm/khôi phục, liên hệ giao hàng và sổ địa chỉ |
| FR-CUST-08 | Xoá mềm/khôi phục khách hàng đồng bộ tài khoản đăng nhập | ✅ `DELETE /customers/:id` vô hiệu hoá account, `PATCH /customers/:id/restore` kích hoạt lại |

**Phạm vi đã làm:** đăng ký thu họ tên, email, giới tính, ngày sinh, ít nhất một số điện thoại và một địa chỉ. Quản trị xem danh sách/tìm kiếm theo tên, email hoặc số điện thoại, tạo kèm account (mật khẩu do quản trị đặt, bắt đổi lần đầu), sửa toàn bộ hồ sơ, xoá mềm và khôi phục. Mọi thao tác quản trị cần quyền `customers:read/create/update/delete` (Super Admin được bỏ qua). Danh sách dùng `deleted=all|false|true`, mặc định `all` để vẫn thấy bản ghi đã xoá và nút khôi phục; phân trang 10/20/50.

`customers` liên kết 1-1 với `users` (tên và email lấy từ `users`, không nhân bản), 1-N với `customer_phones` và `customer_addresses`; cờ chính `isPrimary`/`isDefault` được chuẩn hoá về đúng một bản ghi mỗi loại. Khách đăng nhập tự quản lý sổ liên hệ tại `/account` qua `GET /customers/me/contacts` và `PUT /customers/me/contacts` (thay thế toàn bộ danh sách trong một transaction, ghi audit trước/sau); số chính và địa chỉ mặc định được dùng sẵn cho checkout. Khách tự sửa họ tên/ngày sinh và xem lịch sử audit ở giao diện người dùng vẫn chưa triển khai (FR-CUST-04).

## 7. Products

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-PROD-01 | Tạo sản phẩm: tên, giá bán | ✅ |
| FR-PROD-02 | Danh sách sản phẩm | ✅ |
| FR-PROD-03 | Thêm `sku` unique | ✅ chuẩn hoá chữ hoa, trùng trả `409`, cả API và UI |
| FR-PROD-04 | Thêm `category` (OTC/TPCN/mỹ phẩm/thiết bị) | 🟡 N-N qua `product_categories`, API đọc và form chọn nhiều danh mục; chưa seed nhóm cố định |
| FR-PROD-05 | Thêm `unit` (viên, hộp, chai, tuýp…) | ✅ |
| FR-PROD-06 | Thêm mô tả, ảnh, cảnh báo | ✅ `description`, `imageUrl`, `warning` |
| FR-PROD-07 | Sửa/xoá/ngừng bán sản phẩm | ✅ sửa, xoá mềm và khôi phục |
| FR-PROD-08 | Tìm kiếm/lọc theo category, khoảng giá, còn hàng | 🟡 API hỗ trợ cả khoảng giá; UI có tìm kiếm, danh mục và tồn kho, chưa có ô lọc khoảng giá |
| FR-PROD-09 | Phân trang | ✅ 10/20/50 |
| FR-PROD-10 | Danh mục công khai cho khách chưa đăng nhập | ⬜ |
| FR-PROD-11 | Không cho giá âm | ✅ |

**Phạm vi đã làm:** quản trị sản phẩm tại `/products` gồm danh sách có lọc/tìm kiếm/phân trang, chi tiết, tạo, sửa, xoá mềm và khôi phục. Form tạo/sửa nhận `sku`, `unit`, `description`, `imageUrl`, `warning` (đều optional) và cho phép chọn nhiều danh mục đang hoạt động. Hạn dùng chỉ nhập trên từng dòng phiếu nhập và được theo dõi theo lô. SKU được chuẩn hoá chữ hoa, kiểm tra trùng ở tầng ứng dụng (`409`) và có ràng buộc unique trong DB. Mỗi sản phẩm liên kết N-N với danh mục qua `product_categories`. Thao tác cần `products:read/create/update/delete` (Super Admin được bỏ qua), còn việc tải danh mục cần `categories:read`. Storefront vẫn dùng dữ liệu mẫu.

## 8. Categories

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-CAT-01 | Tạo danh mục: tên, slug, mô tả | ✅ slug tự sinh từ tên khi bỏ trống |
| FR-CAT-02 | Danh sách, tìm kiếm, lọc trạng thái xoá, phân trang | ✅ 10/20/50 |
| FR-CAT-03 | Chi tiết danh mục, kể cả bản ghi đã xoá | ✅ |
| FR-CAT-04 | Sửa tên/slug/mô tả; chặn trùng tên hoặc slug | ✅ |
| FR-CAT-05 | Xoá mềm và khôi phục | ✅ chung permission `categories:delete` |
| FR-CAT-06 | Liên kết N-N với sản phẩm | ✅ danh sách id sản phẩm hiển thị read-only ở chi tiết; liên kết được chỉnh từ form sản phẩm |
| FR-CAT-07 | Ghi audit cho tạo/sửa/xoá/khôi phục | ✅ qua `RecordAuditLogCommand`, `entityType = categories` |

**Phạm vi đã làm:** trang `/categories` có danh sách, lọc, phân trang, tạo, sửa, xoá mềm, khôi phục và chi tiết. Mọi endpoint cần `categories:read/create/update/delete` (Super Admin được bỏ qua). Quan hệ với sản phẩm là N-N qua `product_categories`; để tránh phụ thuộc vòng giữa hai module, form danh mục không sửa trực tiếp danh sách sản phẩm mà hiển thị liên kết hiện có.

## 9. Suppliers

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-SUP-01 | Tạo nhà cung cấp, sinh mã `SUP-0001` | ✅ |
| FR-SUP-02 | Danh sách nhà cung cấp | ✅ |
| FR-SUP-03 | Sửa thông tin | ✅ |
| FR-SUP-04 | Xoá/khôi phục nhà cung cấp (soft delete) | ✅ |
| FR-SUP-05 | Chặn thao tác trùng trạng thái xoá (đã xoá / chưa xoá) | ✅ |
| FR-SUP-06 | Tìm kiếm/lọc theo trạng thái xoá | ✅ |
| FR-SUP-07 | Xem chi tiết nhà cung cấp (kể cả đã xoá) | ✅ |
| FR-SUP-08 | Phân trang danh sách, chọn 10/20/50 bản ghi mỗi trang | ✅ |

## 10. Goods receipts (phiếu nhập)

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-GR-01 | Tạo phiếu nhập `pending` với ≥ 1 dòng | ✅ |
| FR-GR-02 | Mỗi dòng: sản phẩm, số lô, số lượng, giá nhập, hạn dùng | ✅ |
| FR-GR-03 | Sinh mã `GR-0001` | ✅ |
| FR-GR-04 | Chặn trùng `(sản phẩm, số lô)` trong cùng phiếu | ✅ |
| FR-GR-05 | Xác nhận phiếu → sinh lô + nhập kho | ✅ |
| FR-GR-06 | Huỷ phiếu `pending` | ✅ |
| FR-GR-07 | Chỉ xác nhận/huỷ phiếu `pending` | ✅ |
| FR-GR-08 | Danh sách/chi tiết phiếu nhập (lọc mã, trạng thái, NCC; phân trang) | ✅ |
| FR-GR-09 | Sửa phiếu `pending` | ⬜ |
| FR-GR-10 | Ghi audit tạo/xác nhận/huỷ | ✅ |
| FR-GR-11 | Chọn sản phẩm trong phiếu nhập bằng ô tìm kiếm theo tên/mã SKU | ✅ |

Form phiếu nhập tìm sản phẩm qua `GET /products?search=...` thay vì bắt cuộn danh sách đầy đủ. Số lượng được gửi dạng số cho API; ô nhập được bố trí thành 2 hàng để dễ đọc.

## 11. Inventories (tồn kho theo lô)

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-INV-01 | Mỗi lô có số lô, số lượng, giá nhập, hạn dùng, trạng thái | ✅ |
| FR-INV-02 | Nhập kho khi xác nhận phiếu, đồng bộ qua `ReceiveStockCommand` trong transaction | ✅ |
| FR-INV-03 | Xuất kho theo `batchId`, không cho âm | ✅ |
| FR-INV-04 | Kiểm kê/điều chỉnh số lượng theo lô | ✅ |
| FR-INV-05 | Xem tồn tổng hợp theo sản phẩm qua `GET /inventories` | ✅ |
| FR-INV-06 | Xem danh sách/chi tiết lô qua `GET /inventories/batches`, `GET /inventories/batches/:id` | ✅ |
| FR-INV-07 | Gợi ý/chặn xuất theo FEFO | ✅ |
| FR-INV-08 | Tự chuyển lô sang `expired`/`out`, chặn bán hàng hết hạn | ✅ Đồng bộ trạng thái khi khởi động/đọc lô; chặn xuất lô hết hạn hoặc hết số lượng |
| FR-INV-09 | Cảnh báo tồn thấp/lô cận hạn | ✅ `GET /inventories/alerts`, UI `/inventories/alerts` |
| FR-INV-10 | Ghi audit xuất/kiểm kê | ✅ |

**Quy tắc**

- Tồn kho lấy từ `batches`/view `inventories`; `products` không còn cột
  `quantity`. Danh sách sản phẩm hiển thị `stockQuantity` và lọc `inStock` từ
  tồn thực tế.
- Xuất kho thủ công qua `IssueBatchStockCommand` vẫn yêu cầu đúng `batchId`;
  riêng luồng tạo đơn tự chọn lô FEFO, bỏ qua lô hết hạn, lô `out` và lô hết số lượng.
- Trạng thái lô tự đồng bộ: hết số lượng → `out`, quá hạn → `expired`, còn
  lại `active`. Sweep chạy khi ứng dụng khởi động và trước khi đọc danh
  sách/chi tiết lô; không cần cron vì trạng thái cũng được cập nhật ở lần đọc
  hoặc ghi kế tiếp.
- Lô còn dùng được trong đúng ngày hết hạn, chỉ tính `expired` từ ngày kế tiếp
  theo múi giờ `Asia/Ho_Chi_Minh`. Xuất kho thủ công chỉ cho lô `active`, còn
  số lượng và chưa quá hạn; lô hết hạn/hết số lượng vẫn nằm trong view cho đến
  khi được kiểm kê hoặc xuất.
- Cảnh báo tồn thấp tính tổng tồn của sản phẩm chưa xoá (kể cả sản phẩm chưa
  có lô, tồn 0) và so với ngưỡng `threshold`, mặc định 10 (1..1000). Cảnh báo
  cận hạn lấy lô còn số lượng có hạn dùng trong `days` ngày tới, mặc định 30
  (1..365), bao gồm cả lô đã hết hạn; trả tối đa `limit` mục (mặc định 50, tối
  đa 200).

## 12. Orders

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-ORD-01 | Tạo đơn từ giỏ hàng, backend tự tính giá | ✅ |
| FR-ORD-02 | Địa chỉ giao, phí giao, ghi chú | ✅ Đơn lưu và hiển thị người nhận, điện thoại, địa chỉ, phí giao, ghi chú |
| FR-ORD-03 | Trạng thái đơn và lịch sử | 🟡 Timeline các mốc trạng thái ở chi tiết đơn (khách và quản trị); lịch sử thao tác đầy đủ tra ở nhật ký hoạt động |
| FR-ORD-04 | Trừ tồn theo lô khi xác nhận đơn | ✅ |
| FR-ORD-05 | Huỷ đơn và hoàn tồn | ✅ `PATCH /orders/:id/cancel` hoàn đúng lô đã xuất, chỉ cho `pending`/`confirmed`, ghi audit trong cùng UoW |
| FR-ORD-06 | Khách xem đơn của mình | ✅ `GET /orders` lấy `userId` từ auth, lọc theo 6 trạng thái, phân trang cursor keyset `createdAt + id` cho infinite scroll; `GET /orders/:id` xem chi tiết; UI `/orders` và `/orders/[id]` |
| FR-ORD-07 | Quản trị xử lý đơn | ✅ `GET /admin/orders` (mọi đơn, lọc trạng thái, cursor), `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status` (quyền `orders:process`); UI `/order-processing` và `/order-processing/[id]`, hiển thị lô đã xuất |
| FR-ORD-08 | Ghi audit | ✅ |
| FR-ORD-09 | Khách mua lại đơn | ✅ `POST /orders/:id/reorder` thêm lại toàn bộ sản phẩm vào giỏ của người dùng hiện tại |
| FR-ORD-10 | Tạo payment và trả thông tin cổng thanh toán | ✅ `GET /payments/orders/:orderId` |
| FR-ORD-11 | Nhận IPN, cập nhật payment và order trong cùng transaction | ✅ `POST /payments/ipn/sepay` |
| FR-ORD-12 | Quản trị tra cứu lịch sử giao dịch thanh toán | ✅ `GET /payments`, UI `/payments` |

## 13. Expenses

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-EXP-01 | Tạo chi phí: tên, nhóm, số tiền VND, ngày, nhà cung cấp, phương thức, ghi chú | ✅ |
| FR-EXP-02 | Trạng thái `pending → approved → supplier_paid → paid` | ✅ |
| FR-EXP-03 | Huỷ chi phí chưa thanh toán (trước `supplier_paid`) | ✅ |
| FR-EXP-04 | Chỉ sửa chi phí `pending` | ✅ |
| FR-EXP-05 | Danh sách/tìm kiếm/lọc theo trạng thái, nhóm, nhà cung cấp | ✅ |
| FR-EXP-06 | Báo cáo chi phí theo nhóm/thời gian | ⬜ |
| FR-EXP-07 | Ghi audit tạo/sửa/duyệt/trả NCC/chi/huỷ | ✅ |

**Quy tắc**

- Mỗi thao tác dùng quyền riêng: `expenses:read/create/update/approve/pay/cancel`; hai bước `supplier_paid` và `paid` dùng chung `expenses:pay`.
- `expenses:delete` có trong catalog nhưng không dùng: huỷ phiếu là `expenses:cancel`, không xoá mềm bản ghi.
- Chuyển trạng thái và sửa phiếu khoá hàng bằng `FOR UPDATE`; phiếu đã chi trả về `409`.

**Nhóm chi phí:** thuê mặt bằng, điện nước, lương, vận chuyển, marketing, văn
phòng phẩm, khác.

## 14. Audit logs

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-AUD-01 | Ghi audit đồng bộ trong cùng transaction nghiệp vụ, không có relay/polling | ✅ |
| FR-AUD-02 | Lưu actor, action, entity, before/after, metadata, IP, user-agent | ✅ |
| FR-AUD-03 | Danh sách có filter actor/entity/action/status/thời gian + phân trang | ✅ UI `/audit-logs` |
| FR-AUD-04 | Xem chi tiết | ✅ UI `/audit-logs/[id]` |
| FR-AUD-05 | Không cho sửa/xoá audit | ✅ (chỉ có API đọc) |
| FR-AUD-06 | Audit commit/rollback cùng nghiệp vụ, không có retry nền | ✅ |

## 15. Reports

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-RPT-01 | Báo cáo doanh thu/lợi nhuận gộp | ✅ API `/reports/sales`, UI `/reports` |
| FR-RPT-02 | Báo cáo tồn kho/giá trị tồn | ✅ API `/reports/inventory`, UI `/reports/inventory` |
| FR-RPT-03 | Báo cáo hàng cận hạn/hết hạn | ✅ API `/reports/expiry`, UI `/reports/expiry` |
| FR-RPT-04 | Xuất CSV/Excel | ✅ CSV qua `/reports/*/export`; nút tải dùng route handler `/reports/export` |

**Quy tắc**

- Doanh thu chỉ tính đơn `completed`, là tiền hàng (`unit_price × quantity`); phí
  giao hiển thị riêng và không cộng vào lợi nhuận gộp.
- Giá vốn lấy từ các lô đã xuất trên `order_lines.issued_batches` nhân
  `batches.unit_cost`; đơn chưa gán lô không có giá vốn.
- Ngày/tháng nhóm theo múi giờ `Asia/Ho_Chi_Minh`; tham số `from`/`to` dạng
  `YYYY-MM-DD`, `to` bao gồm cả ngày đó.
- Tồn kho và cận hạn chỉ tính lô còn số lượng (`batches.quantity > 0`) của sản
  phẩm chưa xoá mềm; giá trị tồn dùng giá nhập từng lô.
- Quyền: doanh thu `reports:view_sales`; tồn kho/cận hạn
  `reports:view_inventory`; xuất file `reports:export`.
- CSV dùng UTF-8 có BOM để Excel đọc đúng tiếng Việt.

## 16. Quy tắc nghiệp vụ xuyên suốt

| Mã | Quy tắc |
|---|---|
| BR-01 | Tiền là số nguyên VND (`bigint`), không dùng số thực |
| BR-02 | Số lượng tồn/phiếu nhập là số nguyên dương |
| BR-03 | Không xuất quá số lượng còn lại của lô |
| BR-04 | Phiếu nhập chỉ xác nhận/huỷ khi `pending` |
| BR-05 | Một phiếu nhập không có dòng trùng `(sản phẩm, số lô)` |
| BR-06 | Mỗi lần ghi nghiệp vụ quan trọng gọi `RecordAuditLogCommand` trong cùng transaction |
| BR-07 | Audit và dữ liệu nghiệp vụ commit/rollback cùng nhau |
| BR-08 | Side-effect (nhập kho, chi phí, vô hiệu hoá user) là command dispatch trực tiếp, không qua event |
| BR-09 | Endpoint ghi yêu cầu permission cụ thể |
| BR-10 | Không bán thuốc kê đơn (ràng buộc danh mục) |
| BR-11 | Không hiển thị/bán lô đã hết hạn (mục tiêu giai đoạn sau) |

## 17. Ưu tiên tiếp theo

1. Lọc khoảng giá trên UI `/products` (API đã hỗ trợ `minPrice`/`maxPrice`).
2. Storefront công khai dùng API thay dữ liệu mẫu (FR-PROD-10).
3. Seed nhóm danh mục cố định OTC/TPCN/mỹ phẩm/thiết bị (FR-PROD-04).
4. `orders` + giỏ hàng + trừ tồn theo lô.
5. API đọc tồn kho/lô, cảnh báo cận hạn.
6. Báo cáo chi phí theo nhóm/thời gian (FR-EXP-06).
