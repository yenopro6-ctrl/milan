export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { error: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(payload?.error || 'Une erreur est survenue.', response.status, payload);
  }
  return payload;
}

export const api = {
  me: () => request('/api/auth/me'),
  login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) =>
    request('/api/auth/register', { method: 'POST', body: { name, email, password } }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  updateProfile: (patch) => request('/api/me', { method: 'PATCH', body: patch }),
  changePassword: (currentPassword, newPassword) =>
    request('/api/me/password', { method: 'POST', body: { currentPassword, newPassword } }),
  courses: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/courses${query ? `?${query}` : ''}`);
  },
  course: (slug) => request(`/api/courses/${slug}`),
  lesson: (id) => request(`/api/lessons/${id}`),
  submitQuiz: (id, answers) => request(`/api/lessons/${id}/quiz`, { method: 'POST', body: { answers } }),
  submitExercises: (id, answers) =>
    request(`/api/lessons/${id}/exercises`, { method: 'POST', body: { answers } }),
  completeLesson: (id) => request(`/api/lessons/${id}/complete`, { method: 'POST' }),
  dashboard: () => request('/api/dashboard'),
  plans: () => request('/api/plans'),
  subscription: () => request('/api/subscription'),
  subscribe: (planCode) => request('/api/subscription', { method: 'POST', body: { planCode } }),
  cancelSubscription: () => request('/api/subscription/cancel', { method: 'POST' }),
};

export function formatPrice(cents) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(
    cents / 100,
  );
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}
