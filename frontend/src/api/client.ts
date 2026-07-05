const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export const api = {
  // Auth endpoints
  requestOTP: async (phone: string) => {
    const response = await fetch(`${BACKEND_URL}/api/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    return response.json();
  },

  verifyOTP: async (phone: string, otp: string) => {
    const response = await fetch(`${BACKEND_URL}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp }),
    });
    return response.json();
  },

  register: async (data: any) => {
    const response = await fetch(`${BACKEND_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },

  // Categories endpoints
  getCategories: async () => {
    const response = await fetch(`${BACKEND_URL}/api/categories`);
    return response.json();
  },

  // Offers endpoints
  getOffers: async (filters?: any) => {
    const params = new URLSearchParams(filters).toString();
    const response = await fetch(`${BACKEND_URL}/api/offers?${params}`);
    return response.json();
  },

  getMyOffers: async (userId: string) => {
    const response = await fetch(`${BACKEND_URL}/api/offers/my/${userId}`);
    return response.json();
  },

  createOffer: async (data: any, userId: string) => {
    const response = await fetch(`${BACKEND_URL}/api/offers?user_id=${userId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },

  // Orders endpoints
  getMyOrders: async (userId: string) => {
    const response = await fetch(`${BACKEND_URL}/api/orders/my/${userId}`);
    return response.json();
  },

  createOrder: async (data: any, userId: string) => {
    const response = await fetch(`${BACKEND_URL}/api/orders?user_id=${userId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },

  updateOrderStatus: async (orderId: string, status: string, userId: string, note?: string) => {
    const response = await fetch(`${BACKEND_URL}/api/orders/${orderId}/status?user_id=${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, note }),
    });
    return response.json();
  },

  // Admin endpoints
  getDashboard: async () => {
    const response = await fetch(`${BACKEND_URL}/api/admin/dashboard`);
    return response.json();
  },

  getRecentOrders: async (limit: number = 10) => {
    const response = await fetch(`${BACKEND_URL}/api/admin/orders/recent?limit=${limit}`);
    return response.json();
  },

  getActivityFeed: async (limit: number = 20) => {
    const response = await fetch(`${BACKEND_URL}/api/admin/activity?limit=${limit}`);
    return response.json();
  },

  getPendingUsers: async () => {
    const response = await fetch(`${BACKEND_URL}/api/admin/users/pending`);
    return response.json();
  },

  verifyUser: async (userId: string, verified: boolean, note?: string) => {
    const response = await fetch(`${BACKEND_URL}/api/admin/users/verify`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, verified, note }),
    });
    return response.json();
  },
};
