/** Cộng tiền dạng chuỗi bigint để không mất chính xác khi tổng lớn. */
export function sumMoney(values: readonly string[]): bigint {
  return values.reduce((total, value) => total + BigInt(value || '0'), 0n);
}

/** Tỷ lệ lãi gộp theo %, làm tròn một chữ số thập phân. */
export function grossMarginPercent(
  grossProfit: bigint,
  revenue: bigint,
): number {
  if (revenue <= 0n) return 0;

  const tenthsOfPercent = (grossProfit * 1000n + revenue / 2n) / revenue;

  return Number(tenthsOfPercent) / 10;
}
