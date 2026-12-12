# Pharmacy OTC

Hệ thống bán thuốc không kê đơn (OTC) — đồ án demo backend với NestJS, CQRS và MikroORM.

## Phạm vi

- Bán **thuốc không kê đơn**, thực phẩm chức năng, mỹ phẩm dược và thiết bị y tế.
- Không kê đơn, không bán thuốc đặc trị, không cung cấp dịch vụ khám chữa bệnh.
- Toàn bộ dữ liệu chỉ phục vụ demo, không phải hệ thống vận hành thật.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/business-model.md](docs/business-model.md) | Mô hình kinh doanh, dòng tiền, chi phí, chỉ số |
| [docs/customers.md](docs/customers.md) | Đối tượng khách hàng, persona, hành trình |
| [docs/scope.md](docs/scope.md) | Phạm vi kinh doanh và phân kỳ |
| [docs/actors.md](docs/actors.md) | Tác nhân và phân quyền |
| [docs/functional-requirements.md](docs/functional-requirements.md) | Yêu cầu chức năng theo module |
| [docs/non-functional-requirements.md](docs/non-functional-requirements.md) | Bảo mật, hiệu năng, độ tin cậy |
| [docs/architecture.md](docs/architecture.md) | Kiến trúc, CQRS, ghi audit đồng bộ, transaction |
| [docs/tech-stack.md](docs/tech-stack.md) | Công nghệ và lý do chọn |
| [docs/data-model.md](docs/data-model.md) | ERD và mô tả bảng |
| [docs/password-reset.md](docs/password-reset.md) | Luồng quên mật khẩu bằng OTP qua email |

## Trạng thái module

| Module | Trạng thái | Nội dung |
|---|---|---|
| `authentication` | ✅ | Đăng ký, đăng nhập, refresh, logout, đổi mật khẩu và reset qua OTP |
| `notifications` | ✅ | Gửi email qua Resend và lưu lịch sử thông báo |
| `authorization` | ✅ | RBAC: role, permission, super admin |
| `users` | 🟡 | Tạo nhân viên kèm account/role, đổi email, gán/bỏ role; vô hiệu hoá/khôi phục account theo vòng đời nhân viên/khách hàng; chưa có list/detail |
| `customers` | ✅ | Tự tạo khi đăng ký; admin tạo/list/detail/sửa/xoá mềm/khôi phục; khách tự quản lý nhiều SĐT/địa chỉ giao hàng |
| `products` | 🟡 | CRUD, SKU, đơn vị, mô tả, ảnh, cảnh báo, N-N danh mục; thiếu danh mục công khai và lọc khoảng giá trên UI |
| `suppliers` | ✅ | Tạo/list/sửa/ngưng/kích hoạt |
| `goods-receipts` | 🟡 | Tạo/list/detail/xác nhận/huỷ phiếu nhập; chưa sửa phiếu `pending` |
| `inventories` | ✅ | Lô, tồn kho, xuất/kiểm kê, cảnh báo tồn thấp/lô cận hạn, tự đồng bộ trạng thái lô và chặn xuất lô hết hạn |
| `orders` | 🟡 | Tạo đơn, tồn kho FEFO, khách xem/huỷ/mua lại, admin xử lý đơn; lịch sử thao tác đầy đủ ở audit log |
| `expenses` | ✅ | Tạo/list/detail/sửa lúc chờ duyệt, duyệt/trả NCC/chi/huỷ phiếu chi |
| `audit-logs` | ✅ | Ghi trong cùng transaction nghiệp vụ, tra cứu theo actor/entity/thời gian |
| `payments` | 🟡 | Tạo payment, nhận IPN SePay, tra cứu lịch sử giao dịch; chưa có ledger |
| `reports` | ✅ | Doanh thu/lợi nhuận gộp, tồn kho/giá trị tồn, cận hạn/hết hạn và xuất CSV |

Ledger mới ở mức thiết kế, xem `docs/ledger`.

## Kiến trúc

- **NestJS + CQRS**: mỗi use case là một command/query handler.
- **Clean Architecture**: mỗi module chia `domain` / `application` / `infrastructure` / `presentation`.
- **MikroORM + PostgreSQL**: entity `Mikro*` ở tầng infrastructure, domain không phụ thuộc ORM.
- **Ghi audit đồng bộ**: `RecordAuditLogCommand` được dispatch trong cùng transaction với nghiệp vụ.
- **Unit of Work**: gom thao tác ghi vào một transaction.
- **Money dạng bigint VND**: không dùng số thực cho tiền tệ.
- **RBAC**: permission theo `resource:action`, Super Admin bỏ qua kiểm tra.

Chi tiết: [docs/architecture.md](docs/architecture.md).

## Chạy local

```bash
cp .env.example .env       # điền biến môi trường
docker compose up -d       # PostgreSQL + Redis + RedisInsight + nginx
cd backend
npm install
npm run migration:up
npm run start:dev
```

API chạy tại `http://localhost:3000/api`, frontend tại `http://localhost:3001`,
và đi qua nginx tại `http://localhost` (`/api/` → backend, `/` → frontend).

### nginx

Service `nginx` dùng `network_mode: host` (Linux) để thấy được backend/frontend
đang chạy trực tiếp trên host qua `127.0.0.1:3000` / `127.0.0.1:3001` và bind
thẳng port 80. Không dùng được trên Docker Desktop (macOS/Windows).

### Tài khoản quản trị

Repo **không chứa tài khoản hoặc mật khẩu mặc định**. Migration
`20261204000000_seed_default_roles` seed sẵn 5 role nghiệp vụ: Quản trị viên,
Dược sĩ, Nhân viên kho, Kế toán, Nhân viên bán hàng. Role `Super Admin` và tài
khoản quản trị đầu tiên vẫn phải tạo thủ công một lần bằng công cụ DB hoặc
script chạy ngoài repo, rồi gán role Super Admin cho tài khoản đó. Không commit
thông tin đăng nhập vào repository.

### Ghi audit

Audit được ghi trong cùng transaction với nghiệp vụ qua
`RecordAuditLogCommand`; không có relay hay hàng đợi cần bật. Nếu transaction
rollback thì cả dữ liệu nghiệp vụ lẫn audit đều không được lưu.

## Kiểm thử

```bash
cd backend
npm test
npm run lint
npm run build
```

## Cấu trúc repo

```
.
├── backend/          # NestJS API
├── docs/             # tài liệu dự án
├── nginx/nginx.conf  # reverse proxy
├── docker-compose.yaml
└── README.md
```
