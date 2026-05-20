import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { reportsApi, type ApiResponse } from '../../services/api';

export type CategoryBreakdown = {
  category_color: string;
  category_id: number;
  category_name: string;
  percentage: number;
  total_amount: number;
  transaction_count: number;
}

export type SummaryData = {
  average_daily_spending: number;
  budget_utilization: number;
  recent_expenses: {
    amount: number;
    category_color: string;
    category_name: string;
    expense_date: string;
    id: number;
  }[];
  remaining_budget: number;
  top_categories: CategoryBreakdown[];
  total_budget: number;
  total_expenses: number;
}

export type TrendData = {
  amount: number;
  count: number;
  date: string;
}

type ReportsState = {
  categoryBreakdown: CategoryBreakdown[];
  error: string | null;
  filters: {
    category_id?: number;
    end_date?: string;
    period?: 'daily' | 'monthly' | 'weekly';
    start_date?: string;
  };
  isLoading: boolean;
  summary: SummaryData | null;
  trends: TrendData[];
}

const initialState: ReportsState = {
  categoryBreakdown: [],
  error: null,
  filters: {},
  isLoading: false,
  summary: null,
  trends: [],
};

// Async thunks
export const fetchSummary = createAsyncThunk(
  'reports/fetchSummary',
  async (parameters?: {
    category_id?: number;
    end_date?: string;
    start_date?: string;
  }, { rejectWithValue }) => {
    try {
      const response = await reportsApi.getSummary(parameters);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch summary';
      return rejectWithValue(errorMessage);
    }
  }
);

export const fetchCategoryBreakdown = createAsyncThunk(
  'reports/fetchCategoryBreakdown',
  async (parameters?: {
    end_date?: string;
    start_date?: string;
  }, { rejectWithValue }) => {
    try {
      const response = await reportsApi.getCategoryBreakdown(parameters);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch category breakdown';
      return rejectWithValue(errorMessage);
    }
  }
);

export const fetchTrends = createAsyncThunk(
  'reports/fetchTrends',
  async (parameters?: {
    end_date?: string;
    period?: 'daily' | 'monthly' | 'weekly';
    start_date?: string;
  }, { rejectWithValue }) => {
    try {
      const response = await reportsApi.getTrends(parameters);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch trends';
      return rejectWithValue(errorMessage);
    }
  }
);

const reportsSlice = createSlice({
  extraReducers: (builder) => {
    builder
      // Fetch Summary
      .addCase(fetchSummary.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchSummary.fulfilled, (state, action) => {
        state.isLoading = false;
        state.summary = action.payload as SummaryData;
      })
      .addCase(fetchSummary.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Category Breakdown
      .addCase(fetchCategoryBreakdown.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchCategoryBreakdown.fulfilled, (state, action) => {
        state.isLoading = false;
        state.categoryBreakdown = action.payload as CategoryBreakdown[];
      })
      .addCase(fetchCategoryBreakdown.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Trends
      .addCase(fetchTrends.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchTrends.fulfilled, (state, action) => {
        state.isLoading = false;
        state.trends = action.payload as TrendData[];
      })
      .addCase(fetchTrends.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
  initialState,
  name: 'reports',
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearFilters: (state) => {
      state.filters = {};
    },
    setFilters: (state, action: PayloadAction<Partial<ReportsState['filters']>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
  },
});

export const { clearError, clearFilters, setFilters } = reportsSlice.actions;
export default reportsSlice.reducer;