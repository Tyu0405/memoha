export function assertGiftWritesOpen() {
  if (process.env.GIFT_WRITE_MAINTENANCE === "1") throw Object.assign(new Error("Quà tặng đang được nâng cấp. Vui lòng thử lại sau."), { statusCode: 503 });
}
