import axiosClient, { newUuid } from './axiosClient'

// Đặt hàng và thanh toán.
const orderApi = {
  // Idempotency-Key giúp bấm đặt hàng hai lần không tạo ra hai đơn.
  createOrder: (payload) =>
    axiosClient.post('/orders', payload, {
      headers: { 'Idempotency-Key': newUuid() },
    }),

  getMyOrders: () => axiosClient.get('/orders/me'),

  cancelOrder: (orderId, reason) => axiosClient.patch(`/orders/${orderId}/cancel`, { reason }),

  // Xin link thanh toán VNPay rồi chuyển hướng trình duyệt sang đó.
  createVnpayUrl: (orderId) => axiosClient.post('/payments/vnpay/create-url', { orderId }),

  validateDiscount: (code, subtotal) =>
    axiosClient.post('/discounts/validate', { code, subtotal }),

  // Mã khách đang dùng được; gửi kèm tạm tính để biết mã nào đủ điều kiện, giảm bao nhiêu.
  getAvailableDiscounts: (subtotal) =>
    axiosClient.get('/discounts/available', { params: { subtotal } }),
}

export default orderApi
