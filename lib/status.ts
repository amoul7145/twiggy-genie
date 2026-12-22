// Status is worked out from the order's age, so no background timer is needed.
export function statusAt(seconds: number, cancelled: boolean) {
  if (cancelled) return "CANCELLED";
  if (seconds < 30) return "PLACED";
  if (seconds < 60) return "ACCEPTED";
  if (seconds < 180) return "PREPARING";
  if (seconds < 300) return "OUT_FOR_DELIVERY";
  return "DELIVERED";
}
