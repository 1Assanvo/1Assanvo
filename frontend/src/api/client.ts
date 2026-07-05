const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Convert HTTP URL to WebSocket URL
export const getWebSocketUrl = () => {
  if (!BACKEND_URL) return '';
  return BACKEND_URL.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:') + '/api/ws/admin';
};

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

  verifyUser: async (userId: string, verified: boolean, adminId: string, note?: string) => {
    const response = await fetch(`${BACKEND_URL}/api/admin/users/verify?admin_id=${adminId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, verified, note }),
    });
    return response.json();
  },

  // Notifications
  getNotifications: async (unreadOnly: boolean = false, limit: number = 50) => {
    const response = await fetch(
      `${BACKEND_URL}/api/admin/notifications?unread_only=${unreadOnly}&limit=${limit}`
    );
    return response.json();
  },

  getDashboard: async (days: number = 7) => {
    const response = await fetch(`${BACKEND_URL}/api/admin/dashboard?days=${days}`);
    return response.json();
  },

  markNotificationRead: async (notificationId: string) => {
    const response = await fetch(
      `${BACKEND_URL}/api/admin/notifications/${notificationId}/read`,
      { method: 'PUT' }
    );
    return response.json();
  },

  markAllNotificationsRead: async () => {
    const response = await fetch(`${BACKEND_URL}/api/admin/notifications/read-all`, {
      method: 'PUT',
    });
    return response.json();
  },

  // Admin role management
  selfPromoteAdmin: async (userId: string, adminRole: string) => {
    const response = await fetch(
      `${BACKEND_URL}/api/admin/self-promote/${userId}?admin_role=${adminRole}`,
      { method: 'POST' }
    );
    return response.json();
  },

  getDisputes: async () => {
    const response = await fetch(`${BACKEND_URL}/api/admin/disputes`);
    return response.json();
  },
};
