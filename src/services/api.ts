import { create } from 'ky';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = __DEV__ 
  ? 'http://localhost:8000/api' 
  : 'https://your-production-api.com/api';

// API Response Types
interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

interface AuthResponse {
  user: {
    id: number;
    name: string;
    email: string;
    currency: string;
    phone?: string;
    created_at: string;
    updated_at: string;
  };
  token: string;
  token_type: string;
}

interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export const api = create({
  hooks: {
    afterResponse: [
      async (request, options, response) => {
        if (response.status === 401) {
          // Token expired, clear storage and redirect to login
          await AsyncStorage.multiRemove(['auth_token', 'user_data']);
          // You can dispatch a logout action here
        }
      },
    ],
    beforeRequest: [
      async (request) => {
        const token = await AsyncStorage.getItem('auth_token');
        if (token) {
          request.headers.set('Authorization', `Bearer ${token}`);
        }
      },
    ],
  },
  prefixUrl: API_BASE_URL,
  timeout: 10_000,
});

// Auth API
export const authApi = {
  login: (data: { email: string; password: string }): Promise<ApiResponse<AuthResponse>> =>
    api.post('auth/login', { json: data }).json(),

  logout: (): Promise<ApiResponse> => api.post('auth/logout').json(),

  me: (): Promise<ApiResponse<AuthResponse['user']>> => api.get('auth/me').json(),

  refresh: (): Promise<ApiResponse<{ token: string }>> => api.post('auth/refresh').json(),

  register: (data: {
    currency?: string;
    email: string;
    name: string;
    password: string;
    password_confirmation: string;
    phone?: string;
  }): Promise<ApiResponse<AuthResponse>> => api.post('auth/register', { json: data }).json(),

};

// File upload type
interface FileUpload {
  uri: string;
  type: string;
  fileName?: string;
}

// Expenses API
export const expensesApi = {
  create: (data: {
    amount: number;
    category_id: number;
    currency?: string;
    expense_date: string;
    note?: string;
    photo?: FileUpload;
  }): Promise<ApiResponse> => {
    const formData = new FormData();
    for (const [key, value] of Object.entries(data)) {
      if (key === 'photo' && value) {
        formData.append('photo', {
          name: value.fileName ?? 'photo.jpg',
          type: value.type ?? 'image/jpeg',
          uri: value.uri,
        } as any);
      } else if (value !== undefined && value !== null) {
        formData.append(key, value.toString());
      }
    }
    return api.post('expenses', { body: formData }).json();
  },

  delete: (id: number): Promise<ApiResponse> => api.delete(`expenses/${id}`).json(),

  getAll: (parameters?: {
    category_id?: number;
    end_date?: string;
    max_amount?: number;
    min_amount?: number;
    page?: number;
    per_page?: number;
    search?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    start_date?: string;
  }): Promise<ApiResponse<PaginatedResponse<unknown>>> => 
    api.get('expenses', { searchParams: parameters }).json(),

  getById: (id: number): Promise<ApiResponse> => api.get(`expenses/${id}`).json(),

  update: (id: number, data: Partial<{
    amount: number;
    category_id: number;
    currency: string;
    expense_date: string;
    note: string;
    photo: FileUpload;
  }>): Promise<ApiResponse> => {
    const formData = new FormData();
    for (const [key, value] of Object.entries(data)) {
      if (key === 'photo' && value) {
        formData.append('photo', {
          name: value.fileName ?? 'photo.jpg',
          type: value.type ?? 'image/jpeg',
          uri: value.uri,
        } as any);
      } else if (value !== undefined && value !== null) {
        formData.append(key, value.toString());
      }
    }
    return api.put(`expenses/${id}`, { body: formData }).json();
  },
};

// Categories API
export const categoriesApi = {
  create: (data: { color: string; icon?: string; name: string; }): Promise<ApiResponse> =>
    api.post('categories', { json: data }).json(),

  delete: (id: number): Promise<ApiResponse> => api.delete(`categories/${id}`).json(),

  getAll: (): Promise<ApiResponse<unknown[]>> => api.get('categories').json(),

  getById: (id: number): Promise<ApiResponse> => api.get(`categories/${id}`).json(),

  update: (id: number, data: Partial<{ color: string; icon: string; name: string; }>): Promise<ApiResponse> =>
    api.put(`categories/${id}`, { json: data }).json(),
};

// Budgets API
export const budgetsApi = {
  create: (data: {
    amount: number;
    category_id?: number;
    currency?: string;
    end_date?: string;
    period: 'custom' | 'monthly' | 'weekly' | 'yearly';
    start_date: string;
  }): Promise<ApiResponse> => api.post('budgets', { json: data }).json(),

  delete: (id: number): Promise<ApiResponse> => api.delete(`budgets/${id}`).json(),

  getAll: (): Promise<ApiResponse<unknown[]>> => api.get('budgets').json(),

  getById: (id: number): Promise<ApiResponse> => api.get(`budgets/${id}`).json(),

  update: (id: number, data: Partial<{
    amount: number;
    category_id: number;
    currency: string;
    end_date: string;
    is_active: boolean;
    period: 'custom' | 'monthly' | 'weekly' | 'yearly';
    start_date: string;
  }>): Promise<ApiResponse> => api.put(`budgets/${id}`, { json: data }).json(),
};

// Reports API
export const reportsApi = {
  getCategoryBreakdown: (parameters?: {
    end_date?: string;
    start_date?: string;
  }): Promise<ApiResponse<unknown[]>> => 
    api.get('reports/category-breakdown', { searchParams: parameters }).json(),

  getSummary: (parameters?: {
    category_id?: number;
    end_date?: string;
    start_date?: string;
  }): Promise<ApiResponse<unknown>> => 
    api.get('reports/summary', { searchParams: parameters }).json(),

  getTrends: (parameters?: {
    end_date?: string;
    period?: 'daily' | 'monthly' | 'weekly';
    start_date?: string;
  }): Promise<ApiResponse<unknown[]>> => 
    api.get('reports/trends', { searchParams: parameters }).json(),
};