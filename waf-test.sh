#!/usr/bin/env bash
BASE="${1:-http://localhost}"

declare -A TESTS=(
  ["SQLi"]="' OR 1=1--"
  ["SQLi union"]="1 UNION SELECT username,password FROM users"
  ["XSS"]="<script>alert(1)</script>"
  ["Path traversal"]="../../etc/passwd"
  ["Hop le"]="paracetamol"
)

for name in "${!TESTS[@]}"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --get \
         --data-urlencode "q=${TESTS[$name]}" "$BASE/")
  printf "%-16s -> %s\n" "$name" "$code"
done