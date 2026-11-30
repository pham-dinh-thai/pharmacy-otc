#!/usr/bin/env bash
# Test rate limit của nginx: flood login (zone auth) và API thường (zone api).
# Dùng IP giả lập riêng để không dính bucket của browser/ngrok đang chạy.
#
# Dùng: ./rate-limit-test.sh [BASE_URL] [SỐ_REQ_LOGIN] [SỐ_REQ_API] [IP_GIẢ_LẬP]
# Ví dụ: ./rate-limit-test.sh http://localhost 20 30 203.0.113.77

set -u

BASE="${1:-http://localhost}"
LOGIN_N="${2:-20}"
API_N="${3:-30}"
CLIENT_IP="${4:-203.0.113.$((RANDOM % 253 + 1))}"
RUN_ID="$(date +%s%N)"

declare -A count
login_429=0
api_429=0

summarize() {
  local label="$1" total="$2"
  local ok=0 limited=0 blocked=0 other=0 code
  for code in "${!count[@]}"; do
    case "$code" in
      200|201|400|401|404|405) ok=$((ok + count[$code])) ;;
      429) limited=$((limited + count[$code])) ;;
      403) blocked=$((blocked + count[$code])) ;;
      *) other=$((other + count[$code])) ;;
    esac
  done
  printf "  %s (tổng %d): qua nginx=%d | 429=%d | 403(WAF)=%d | khác=%d\n" \
    "$label" "$total" "$ok" "$limited" "$blocked" "$other"
}

printf "Base URL      : %s\n" "$BASE"
printf "IP giả lập    : %s (X-Forwarded-For)\n" "$CLIENT_IP"
printf "Mỗi email là duy nhất để không dính rate limit của backend (keyBy email).\n"

# ---- Phase 1: /api/authentication/login -> zone auth (10r/m, burst 5) ----
printf "\n[1] Flood POST /api/authentication/login (%d request)...\n" "$LOGIN_N"
count=()
for ((i = 1; i <= LOGIN_N; i++)); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 \
    -H "X-Forwarded-For: ${CLIENT_IP}" \
    -H 'Content-Type: application/json' \
    --data "{\"email\":\"rl-${RUN_ID}-${i}@example.com\",\"password\":\"Paracetamol123\"}" \
    "${BASE}/api/authentication/login")
  count[$code]=$(( ${count[$code]:-0} + 1 ))
  [ "$code" = "429" ] && login_429=$((login_429 + 1))
  printf "  req %2d -> %s\n" "$i" "$code"
done
summarize "Login" "$LOGIN_N"

# ---- Phase 2: API thường -> zone api (60r/m, burst 20) ----
printf "\n[2] Flood GET /api/rate-limit-probe (%d request)...\n" "$API_N"
count=()
for ((i = 1; i <= API_N; i++)); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 \
    -H "X-Forwarded-For: ${CLIENT_IP}" \
    "${BASE}/api/rate-limit-probe")
  count[$code]=$(( ${count[$code]:-0} + 1 ))
  [ "$code" = "429" ] && api_429=$((api_429 + 1))
  printf "  req %2d -> %s\n" "$i" "$code"
done
summarize "API thường" "$API_N"

printf "\nKết luận\n"
if [ "$login_429" -gt 0 ]; then
  printf "  PASS: rate limit login hoạt động (%d request bị 429).\n" "$login_429"
else
  printf "  FAIL: không có 429 ở login. Kiểm tra lại nginx config / IP giả lập.\n"
fi
if [ "$api_429" -gt 0 ]; then
  printf "  PASS: rate limit API thường hoạt động (%d request bị 429).\n" "$api_429"
else
  printf "  NOTE: API thường chưa vượt ngưỡng (thử tăng số request).\n"
fi
printf "  Gợi ý: nếu thấy nhiều 403, đó là WAF chặn chứ không phải rate limit.\n"

[ "$login_429" -gt 0 ] || exit 1
exit 0
