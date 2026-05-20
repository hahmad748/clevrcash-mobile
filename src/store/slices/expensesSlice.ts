import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { expensesApi, type ApiResponse, type PaginatedResponse } from '../../services/api';

export type Category = {
  color: string;
  created_at: string;
  icon?: string;
  id: number;
  is_default: boolean;
  name: string;
  updated_at: string;
  user_id?: number;
}

export type Expense = {
  amount: number;
  category?: Category;
  category_id: number;
  created_at: string;
  currency: string;
  expense_date: string;
  id: number;
  note?: string;
  photo_url?: string;
  updated_at: string;
  user_id: number;
}

type ExpensesState = {
  currentExpense: Expense | null;
  error: string | null;
  expenses: Expense[];
  filters: {
    category_id?: number;
    end_date?: string;
    max_amount?: number;
    min_amount?: number;
    search?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    start_date?: string;
  };
  isLoading: boolean;
  pagination: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  } | null;
}

const initialState: ExpensesState = {
  currentExpense: null,
  error: null,
  expenses: [],
  filters: {
    sort_by: 'expense_date',
    sort_order: 'desc',
  },
  isLoading: false,
  pagination: null,
};

// Async thunks
export const fetchExpenses = createAsyncThunk(
  'expenses/fetchExpenses',
  async (parameters?: {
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
  }, { rejectWithValue }) => {
    try {
      const response = await expensesApi.getAll(parameters);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch expenses';
      return rejectWithValue(errorMessage);
    }
  }
);

export const fetchExpenseById = createAsyncThunk(
  'expenses/fetchExpenseById',
  async (id: number, { rejectWithValue }) => {
    try {
      const response = await expensesApi.getById(id);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch expense';
      return rejectWithValue(errorMessage);
    }
  }
);

export const createExpense = createAsyncThunk(
  'expenses/createExpense',
  async (data: {
    amount: number;
    category_id: number;
    currency?: string;
    expense_date: string;
    note?: string;
    photo?: unknown;
  }, { rejectWithValue }) => {
    try {
      const response = await expensesApi.create(data);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create expense';
      return rejectWithValue(errorMessage);
    }
  }
);

export const updateExpense = createAsyncThunk(
  'expenses/updateExpense',
  async ({ data, id }: {
    data: Partial<{
      amount: number;
      category_id: number;
      currency: string;
      expense_date: string;
      note: string;
      photo: unknown;
    }>;
    id: number;
  }, { rejectWithValue }) => {
    try {
      const response = await expensesApi.update(id, data);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update expense';
      return rejectWithValue(errorMessage);
    }
  }
);

export const deleteExpense = createAsyncThunk(
  'expenses/deleteExpense',
  async (id: number, { rejectWithValue }) => {
    try {
      const response = await expensesApi.delete(id);
      return response.success ? id : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete expense';
      return rejectWithValue(errorMessage);
    }
  }
);

const expensesSlice = createSlice({
  extraReducers: (builder) => {
    builder
      // Fetch Expenses
      .addCase(fetchExpenses.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        state.isLoading = false;
        const response = action.payload as PaginatedResponse<Expense>;
        state.expenses = response.data;
        state.pagination = {
          current_page: response.current_page,
          last_page: response.last_page,
          per_page: response.per_page,
          total: response.total,
        };
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Expense by ID
      .addCase(fetchExpenseById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchExpenseById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentExpense = action.payload as Expense;
      })
      .addCase(fetchExpenseById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Create Expense
      .addCase(createExpense.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createExpense.fulfilled, (state, action) => {
        state.isLoading = false;
        state.expenses.unshift(action.payload as Expense);
      })
      .addCase(createExpense.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Update Expense
      .addCase(updateExpense.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateExpense.fulfilled, (state, action) => {
        state.isLoading = false;
        const updatedExpense = action.payload as Expense;
        const index = state.expenses.findIndex(expense => expense.id === updatedExpense.id);
        if (index !== -1) {
          state.expenses[index] = updatedExpense;
        }
        if (state.currentExpense?.id === updatedExpense.id) {
          state.currentExpense = updatedExpense;
        }
      })
      .addCase(updateExpense.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Delete Expense
      .addCase(deleteExpense.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(deleteExpense.fulfilled, (state, action) => {
        state.isLoading = false;
        const deletedId = action.payload as number;
        state.expenses = state.expenses.filter(expense => expense.id !== deletedId);
        if (state.currentExpense?.id === deletedId) {
          state.currentExpense = null;
        }
      })
      .addCase(deleteExpense.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
  initialState,
  name: 'expenses',
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearFilters: (state) => {
      state.filters = {
        sort_by: 'expense_date',
        sort_order: 'desc',
      };
    },
    setCurrentExpense: (state, action: PayloadAction<Expense | null>) => {
      state.currentExpense = action.payload;
    },
    setFilters: (state, action: PayloadAction<Partial<ExpensesState['filters']>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
  },
});

export const { clearError, clearFilters, setCurrentExpense, setFilters } = expensesSlice.actions;
export default expensesSlice.reducer;