import axios from 'axios';

// Base URL of the Express backend. Configure via .env in create-react-app
// with REACT_APP_API_URL if the backend runs somewhere other than localhost:5001.
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // send the httpOnly auth cookie with every request
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- Auth ------------------------------------------------------------------
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  session: () => api.get('/auth/session'),
  updateMe: (data) => api.put('/auth/me', data),
  // New: requires the current password, so a stolen cookie alone can't
  // take over the account by rotating the password.
  changePassword: (data) => api.put('/auth/me/password', data),
};

// --- Finance -----------------------------------------------------------------
export const financeApi = {
  getTransactions: (params) => api.get('/finance/transactions', { params }),
  createTransaction: (data) => api.post('/finance/transactions', data),
  updateTransaction: (id, data) => api.put(`/finance/transactions/${id}`, data),
  deleteTransaction: (id) => api.delete(`/finance/transactions/${id}`),
  getSummary: () => api.get('/finance/summary'),
};

// --- Productivity ------------------------------------------------------------
export const productivityApi = {
  getSubjects: () => api.get('/productivity/subjects'),
  createSubject: (data) => api.post('/productivity/subjects', data),
  updateSubject: (id, data) => api.put(`/productivity/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/productivity/subjects/${id}`),
  getBlocks: () => api.get('/productivity/blocks'),
  createBlock: (data) => api.post('/productivity/blocks', data),
  updateBlock: (id, data) => api.put(`/productivity/blocks/${id}`, data),
  deleteBlock: (id) => api.delete(`/productivity/blocks/${id}`),
  getPreferences: () => api.get('/productivity/preferences'),
  savePreferences: (data) => api.put('/productivity/preferences', data),
  getGrowth: (params) => api.get('/productivity/growth', { params }),
  saveGrowth: (data) => api.put('/productivity/growth', data),
  setCharacter: (character) => api.put('/productivity/growth', { character }),
  discover: (item) => api.post('/productivity/growth/discover', { item }),
  timerEvent: (data) => api.post('/productivity/timer', data),
  getHeatmap: (params) => api.get('/productivity/heatmap', { params }),
  getFocusSessions: () => api.get('/productivity/focus-sessions'),
  createFocusSession: (data) => api.post('/productivity/focus-sessions', data),
  getActivities: (params) => api.get('/productivity/activities', { params }),
  createActivity: (formData) =>
    api.post('/productivity/activities', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  updateActivity: (id, formData) =>
    api.put(`/productivity/activities/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteActivity: (id) => api.delete(`/productivity/activities/${id}`),
  getSummary: () => api.get('/productivity/summary'),
};

export const getFileUrl = (relativePath) => {
  if (!relativePath) return null;
  const origin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${origin}${relativePath}`;
};

export default api;
