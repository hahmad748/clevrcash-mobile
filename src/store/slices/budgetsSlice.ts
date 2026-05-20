import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { budgetsApi, type ApiResponse } from '../../services/api';

export type Budget = {
  amount: number;
  category?: {
    id: number;
    name: string;
    color: string;
    icon?: string;
  };
  category_id?: number;
  created_at: string;
  currency: string;
  end_date?: string;
  id: number;
  is_active: boolean;
  period: 'custom' | 'monthly' | 'weekly' | 'yearly';
  start_date: string;
  updated_at: string;
  user_id: number;
}

type BudgetsState = {
  budgets: Budget[];
  currentBudget: Budget | null;
  error: string | null;
  isLoading: boolean;
}

const initialState: BudgetsState = {
  budgets: [],
  currentBudget: null,
  error: null,
  isLoading: false,
};

// Async thunks
export const fetchBudgets = createAsyncThunk(
  'budgets/fetchBudgets',
  async (_, { rejectWithValue }) => {
    try {
      const response = await budgetsApi.getAll();
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch budgets';
      return rejectWithValue(errorMessage);
    }
  }
);

export const fetchBudgetById = createAsyncThunk(
  'budgets/fetchBudgetById',
  async (id: number, { rejectWithValue }) => {
    try {
      const response = await budgetsApi.getById(id);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch budget';
      return rejectWithValue(errorMessage);
    }
  }
);

export const createBudget = createAsyncThunk(
  'budgets/createBudget',
  async (data: {
    amount: number;
    category_id?: number;
    currency?: string;
    end_date?: string;
    period: 'custom' | 'monthly' | 'weekly' | 'yearly';
    start_date: string;
  }, { rejectWithValue }) => {
    try {
      const response = await budgetsApi.create(data);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create budget';
      return rejectWithValue(errorMessage);
    }
  }
);

export const updateBudget = createAsyncThunk(
  'budgets/updateBudget',
  async ({ id, data }: { 
    id: number; 
    data: Partial<{
      amount: number;
      category_id: number;
      currency: string;
      end_date: string;
      is_active: boolean;
      period: 'custom' | 'monthly' | 'weekly' | 'yearly';
      start_date: string;
    }> 
  }, { rejectWithValue }) => {
    try {
      const response = await budgetsApi.update(id, data);
      return response.success ? response.data : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update budget';
      return rejectWithValue(errorMessage);
    }
  }
);

export const deleteBudget = createAsyncThunk(
  'budgets/deleteBudget',
  async (id: number, { rejectWithValue }) => {
    try {
      const response = await budgetsApi.delete(id);
      return response.success ? id : rejectWithValue(response.message);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete budget';
      return rejectWithValue(errorMessage);
    }
  }
);

const budgetsSlice = createSlice({
  extraReducers: (builder) => {
    builder
      // Fetch Budgets
      .addCase(fetchBudgets.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBudgets.fulfilled, (state, action) => {
        state.isLoading = false;
        state.budgets = action.payload as Budget[];
      })
      .addCase(fetchBudgets.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Budget by ID
      .addCase(fetchBudgetById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBudgetById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentBudget = action.payload as Budget;
      })
      .addCase(fetchBudgetById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Create Budget
      .addCase(createBudget.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createBudget.fulfilled, (state, action) => {
        state.isLoading = false;
        state.budgets.push(action.payload as Budget);
      })
      .addCase(createBudget.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Update Budget
      .addCase(updateBudget.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateBudget.fulfilled, (state, action) => {
        state.isLoading = false;
        const updatedBudget = action.payload as Budget;
        const index = state.budgets.findIndex(budget => budget.id === updatedBudget.id);
        if (index !== -1) {
          state.budgets[index] = updatedBudget;
        }
        if (state.currentBudget?.id === updatedBudget.id) {
          state.currentBudget = updatedBudget;
        }
      })
      .addCase(updateBudget.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Delete Budget
      .addCase(deleteBudget.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(deleteBudget.fulfilled, (state, action) => {
        state.isLoading = false;
        const deletedId = action.payload as number;
        state.budgets = state.budgets.filter(budget => budget.id !== deletedId);
        if (state.currentBudget?.id === deletedId) {
          state.currentBudget = null;
        }
      })
      .addCase(deleteBudget.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
  initialState,
  name: 'budgets',
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setCurrentBudget: (state, action: PayloadAction<Budget | null>) => {
      state.currentBudget = action.payload;
    },
  },
});

export const { clearError, setCurrentBudget } = budgetsSlice.actions;
export default budgetsSlice.reducer;