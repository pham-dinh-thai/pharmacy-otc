# Quên mật khẩu (OTP qua email)

> Trạng thái: ✅ đã triển khai. Đây là tài liệu thiết kế/nghiệp vụ của luồng
> đang chạy trong code, không phải bản thiết kế tương lai.

## 1. Phạm vi

Luồng quên mật khẩu gồm 2 bước, đều là endpoint công khai (không cần
`Authorization: Bearer`):

1. **Yêu cầu OTP**: client gửi email → hệ thống tạo OTP, lưu Redis và gửi email.
2. **Xác nhận OTP + đặt mật khẩu mới**: client gửi email + OTP + mật khẩu mới →
   hệ thống đối chiếu OTP, đổi mật khẩu, ghi audit và thu hồi refresh token.

Phân chia module:

| Module | Trách nhiệm |
|---|---|
| `authentication` | Tạo/lưu OTP, verify OTP, đổi mật khẩu, ghi audit, thu hồi refresh token |
| `notifications` | Nhận command gửi thông báo, gọi Resend và lưu bản ghi `notifications` |

`notifications` **không** chứa logic reset password. `authentication` không gọi
trực tiếp email provider mà dispatch `PasswordResetNotifyCommand`.

Endpoint cũ `PATCH /api/authentication/password/forgot` đã bị xoá; giờ trả
`404`. Thay vào đó dùng 2 endpoint dưới đây.

### Giao diện

| Bước | Route | Nội dung |
|---|---|---|
| 1 | `/forgot-password` | Nhập email đã đăng ký để nhận OTP |
| 2 | `/forgot-password/verify?email=…` | Nhập OTP, mật khẩu mới và xác nhận; có nút gửi lại mã |

Trang đăng nhập có link “Quên mật khẩu?”. Đặt lại thành công chuyển về
`/login?passwordChanged=1` để đăng nhập bằng mật khẩu mới. Lỗi backend được
map thành thông báo tiếng Việt theo `code` (`OTP_INVALID`, `INVALID_PASSWORD`,
`CAN_NOT_SEND_NOTIFICATION`, rate limit 429).

## 2. API

Base prefix: `/api/authentication`.

| Bước | Method | Path | Auth | Rate limit | Success |
|---|---|---|---|---|---|
| Yêu cầu OTP | `POST` | `/password/reset` | Không | 5 request / 60s / email | `204 No Content` |
| Xác nhận OTP | `POST` | `/password/reset/verify` | Không | 5 request / 60s / email | `204 No Content` |

### 2.1. Yêu cầu OTP

```http
POST /api/authentication/password/reset
Content-Type: application/json

{
  "email": "customer@example.com"
}
```

`email` được `trim()`, phải đúng định dạng email và dài tối đa 255 ký tự.

### 2.2. Xác nhận OTP và đặt mật khẩu mới

```http
POST /api/authentication/password/reset/verify
Content-Type: application/json

{
  "email": "customer@example.com",
  "otp": 123456,
  "newPassword": "newPassword123",
  "newPasswordConfirmation": "newPassword123"
}
```

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `email` | string | `trim()`, `IsEmail`, tối đa 255 ký tự |
| `otp` | number | số nguyên `100000`–`999999` |
| `newPassword` | string | 8–128 ký tự, có ít nhất 1 chữ cái và 1 chữ số (validate ở domain) |
| `newPasswordConfirmation` | string | phải giống `newPassword` |

`ValidationPipe` chạy với `whitelist: true`, `forbidNonWhitelisted: true`,
`transform: true`: field lạ bị từ chối, `otp` truyền dạng chuỗi số được convert
sang number.

## 3. Luồng xử lý

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctrl as AuthenticationController
    participant RL as RateLimitGuard Redis
    participant CB as CommandBus
    participant RR as RequestPasswordResetHandler
    participant RH as ResetPasswordHandler
    participant OS as RedisOtpStoreAdapter
    participant RT as RedisRefreshTokenStoreAdapter
    participant NH as PasswordResetNotifyHandler
    participant R as Resend
    participant PG as PostgreSQL

    C->>Ctrl: POST /password/reset { email }
    Ctrl->>RL: 5 req/60s theo email
    RL-->>Ctrl: OK
    Ctrl->>CB: RequestPasswordResetCommand(email)
    CB->>RR: execute
    RR->>CB: IsUserExistsByEmailCommand
    CB-->>RR: true / false
    RR->>OS: save(otp:${email}, 6 chữ số, TTL 300s)
    RR->>CB: PasswordResetNotifyCommand(email, otp)
    CB->>NH: execute
    NH->>R: gửi email (subject/text chứa OTP)
    NH->>PG: INSERT notifications

    C->>Ctrl: POST /password/reset/verify { email, otp, newPassword... }
    Ctrl->>RL: 5 req/60s theo email
    Ctrl->>CB: ResetPasswordCommand(...)
    CB->>RH: execute
    RH->>OS: getOrThrows(email) + so sánh otp
    RH->>PG: UoW BEGIN
    RH->>PG: UPDATE accounts.password (Argon2id)
    RH->>CB: RecordAuditLogCommand(change_password)
    CB->>PG: INSERT audit_logs
    RH->>PG: COMMIT
    RH->>RT: revokeAll(userId)
    RH->>OS: delete(otp:${email})
```

Bên trong `ResetPasswordHandler`, việc đối chiếu OTP là private method
`verifyOtp(email, otp)`, được gọi trước khi đụng vào dữ liệu. Đổi mật khẩu và
ghi audit nằm trong cùng `IUnitOfWork.run()` (xem
[architecture.md](architecture.md#4-luồng-xử-lý-một-request-ghi)). Việc thu hồi
refresh token và xoá OTP diễn ra sau khi transaction commit.

## 4. Quy tắc nghiệp vụ

- OTP là 6 chữ số, sinh bằng `crypto.randomInt`, TTL **5 phút** trong Redis.
- Key Redis được chuẩn hoá: `otp:${email.trim().toLowerCase()}`; key bị xoá sau
  khi reset thành công nên **OTP dùng được một lần**.
- Gửi lại request sẽ tạo OTP mới và ghi đè OTP cũ trong Redis.
- Email gửi qua provider Resend với subject `Request password reset`, nội dung
  chứa OTP và thông tin hết hạn sau 5 phút.
- Mỗi lần gửi email thành công tạo một bản ghi `notifications` (`type = email`).
- Mật khẩu mới được hash Argon2id; phải khác/xác nhận trùng khớp và thoả rules
  của `Password` value object.
- Audit log: `action = change_password`, `entityType = accounts`,
  `reason = password_reset`, `actorType = system`, `actorLabel = email`, kèm IP
  và user-agent từ request.
- Sau khi đổi mật khẩu, toàn bộ refresh token của user bị thu hồi → các phiên
  cũ phải đăng nhập lại.

## 5. Lỗi thường gặp

| HTTP | Code / nguồn | Trường hợp |
|---|---|---|
| `400` | `ValidationPipe` | Sai định dạng email, OTP không phải số 6 chữ số, field lạ, xác nhận mật khẩu sai độ dài |
| `409` | `NEW_PASSWORD_CONFIRMATION_MISMATCH` | `newPassword` khác `newPasswordConfirmation` |
| `422` | `CAN_NOT_SEND_NOTIFICATION` | Email không tồn tại ở bước yêu cầu OTP |
| `422` | `OTP_INVALID` | OTP sai, hết hạn hoặc đã bị consume |
| `422` | `INVALID_PASSWORD` | Mật khẩu mới thiếu chữ cái/chữ số hoặc sai độ dài |
| `429` | `RateLimitGuard` | Vượt quá 5 request/60s cho cùng email |
| `404` | Nest | Endpoint cũ `/api/authentication/password/forgot` |

Lỗi domain dùng mã chung khai báo trong
[`domain-exception-codes.ts`](../backend/src/shared/domain/exceptions/domain-exception-codes.ts).

## 6. Dữ liệu và vận hành

| Thành phần | Chi tiết |
|---|---|
| Redis | Key `otp:<email>`, TTL 300s; key rate limit `rate:<prefix>:<identity>` |
| PostgreSQL | Bảng `notifications` (`id`, `type`, `to`, `subject`, `text`, `created_at`) |
| Migration | `Migration20261203000000_add_notifications.ts` |
| Biến môi trường | `RESEND_API`, `RESEND_FROM`, `RESEND_REPLY_TO` (xem `.env.example`) |

Trước khi chạy luồng lần đầu, áp migration và đảm bảo backend đọc được 3 biến
`RESEND_*` (adapter dùng `getOrThrow`, thiếu biến là app không khởi động được):

```bash
docker compose exec backend npm run migration:up
```

Mẫu request: [`backend/requests/authentication.http`](../backend/requests/authentication.http).

## 7. So chiếu yêu cầu

| Mã | Yêu cầu | Trạng thái |
|---|---|---|
| FR-AUTH-06 | Quên/đổi mật khẩu qua email | ✅ OTP qua email + đặt mật khẩu mới |
| FR-NOT-01 | Gửi email thông báo | ✅ Resend qua `IEmailProviderPort` |
| FR-NOT-02 | Lưu lịch sử thông báo | ✅ bảng `notifications` |
| NFR-SEC-01 | Mật khẩu không lưu plaintext | ✅ Argon2id |
| NFR-SEC-08 | Rate limit | ✅ 5/60s theo email cho 2 endpoint reset |
| NFR-SEC-13 | OTP dùng một lần, có hạn | ✅ TTL 5 phút + xoá sau khi dùng |
| NFR-REL-01/02 | Transaction + audit cùng commit | ✅ đổi mật khẩu và audit trong UoW |

## 8. Hạn chế đã biết

- Bước yêu cầu OTP trả `CAN_NOT_SEND_NOTIFICATION` khi email không tồn tại, nên
  vẫn có thể bị dùng để dò tài khoản. Cân nhắc trả `204` im lặng nếu cần chống
  user enumeration.
- Nội dung email (có OTP) được lưu plaintext trong `notifications.text`; nên coi
  bảng này là dữ liệu nhạy cảm hoặc tách riêng nội dung template với mã OTP.
- Reset endpoint lại tạo OTP mới nhưng không có cơ chế huỷ/gửi lại riêng; OTP cũ
  bị ghi đè.
- Gửi email thất bại vẫn để OTP trong Redis đến hết TTL (không có retry/job dọn).
- OTP bị xoá ngay cả khi account không tìm thấy hoặc đã bị vô hiệu hoá; thực tế
  hiếm vì bước request đã kiểm tra user tồn tại.
