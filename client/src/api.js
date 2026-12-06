const TOKEN_KEY = 'marlow_auth_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
}

async function request(url, { method = 'GET', body, token } = {}) {
  const authToken = token ?? getStoredToken();
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

function toQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  auth: {
    login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
    register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
    me: () => request('/api/auth/me'),
  },
  hotels: {
    list: (params) => request(`/api/hotels${toQuery(params)}`),
    detail: (slugOrId, params) => request(`/api/hotels/${encodeURIComponent(slugOrId)}${toQuery(params)}`),
  },
  bookings: {
    list: () => request('/api/bookings'),
    detail: (id) => request(`/api/bookings/${id}`),
    create: (payload) => request('/api/bookings', { method: 'POST', body: payload }),
    pay: (id, payload) => request(`/api/bookings/${id}/pay`, { method: 'POST', body: payload }),
    cancel: (id) => request(`/api/bookings/${id}/cancel`, { method: 'POST' }),
  },
  admin: {
    overview: () => request('/api/admin/overview'),
    bookings: (params) => request(`/api/admin/bookings${toQuery(params)}`),
    confirmBooking: (id) => request(`/api/admin/bookings/${id}/confirm`, { method: 'POST' }),
    rejectBooking: (id) => request(`/api/admin/bookings/${id}/reject`, { method: 'POST' }),
    cancelBooking: (id) => request(`/api/admin/bookings/${id}/cancel`, { method: 'POST' }),
    hotels: () => request('/api/admin/hotels'),
    createHotel: (payload) => request('/api/admin/hotels', { method: 'POST', body: payload }),
    updateHotel: (id, payload) => request(`/api/admin/hotels/${id}`, { method: 'PUT', body: payload }),
    deleteHotel: (id) => request(`/api/admin/hotels/${id}`, { method: 'DELETE' }),
    createRoom: (hotelId, payload) =>
      request(`/api/admin/hotels/${hotelId}/rooms`, { method: 'POST', body: payload }),
    updateRoom: (id, payload) => request(`/api/admin/rooms/${id}`, { method: 'PUT', body: payload }),
    deleteRoom: (id) => request(`/api/admin/rooms/${id}`, { method: 'DELETE' }),
  },
};
