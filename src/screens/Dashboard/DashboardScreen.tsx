import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { SafeScreen } from '../../components/templates/SafeScreen';
import { AppDispatch, RootState } from '../../store';
import { fetchExpenses } from '../../store/slices/expensesSlice';
import { fetchCategoryBreakdown, fetchSummary } from '../../store/slices/reportsSlice';

const { width } = Dimensions.get('window');

export const DashboardScreen: React.FC = () => {
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'month' | 'week' | 'year'>('month');

  const dispatch = useDispatch<AppDispatch>();
  const { categoryBreakdown, isLoading, summary } = useSelector((state: RootState) => state.reports);
  const { expenses } = useSelector((state: RootState) => state.expenses);
  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod]);

  const loadDashboardData = async () => {
    const endDate = new Date();
    const startDate = new Date();
    
    switch (selectedPeriod) {
      case 'month': {
        startDate.setMonth(endDate.getMonth() - 1);
        break;
      }
      case 'week': {
        startDate.setDate(endDate.getDate() - 7);
        break;
      }
      case 'year': {
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
      }
    }

    await Promise.all([
      dispatch(fetchSummary({
        end_date: endDate.toISOString().split('T')[0],
        start_date: startDate.toISOString().split('T')[0],
      })),
      dispatch(fetchCategoryBreakdown({
        end_date: endDate.toISOString().split('T')[0],
        start_date: startDate.toISOString().split('T')[0],
      })),
      dispatch(fetchExpenses({
        end_date: endDate.toISOString().split('T')[0],
        per_page: 5,
        start_date: startDate.toISOString().split('T')[0],
      })),
    ]);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const formatCurrency = (amount: number, currency = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      currency: currency,
      style: 'currency',
    }).format(amount);
  };

  const getPeriodText = () => {
    switch (selectedPeriod) {
      case 'month': { return 'This Month';
      }
      case 'week': { return 'This Week';
      }
      case 'year': { return 'This Year';
      }
      default: { return 'This Month';
      }
    }
  };

  return (
    <SafeScreen>
      <ScrollView
        refreshControl={
          <RefreshControl onRefresh={onRefresh} refreshing={refreshing} />
        }
        style={styles.container}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0] || 'User'}!</Text>
            <Text style={styles.subtitle}>Here's your spending overview</Text>
          </View>
        </View>

        {/* Period Selector */}
        <View style={styles.periodSelector}>
          {(['week', 'month', 'year'] as const).map((period) => (
            <TouchableOpacity
              key={period}
              onPress={() => { setSelectedPeriod(period); }}
              style={[
                styles.periodButton,
                selectedPeriod === period && styles.periodButtonActive,
              ]}
            >
              <Text style={[
                styles.periodButtonText,
                selectedPeriod === period && styles.periodButtonTextActive,
              ]}>
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Summary Cards */}
        {summary ? <View style={styles.summaryContainer}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total Spent</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(summary.total_expenses, user?.currency)}
              </Text>
              <Text style={styles.summaryPeriod}>{getPeriodText()}</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Budget Used</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(summary.total_budget, user?.currency)}
              </Text>
              <Text style={styles.summaryPeriod}>Available</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Remaining</Text>
              <Text style={[
                styles.summaryValue,
                summary.remaining_budget < 0 && styles.summaryValueNegative,
              ]}>
                {formatCurrency(summary.remaining_budget, user?.currency)}
              </Text>
              <Text style={styles.summaryPeriod}>Budget</Text>
            </View>
          </View> : null}

        {/* Category Breakdown */}
        {categoryBreakdown.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Spending by Category</Text>
            <View style={styles.categoryList}>
              {categoryBreakdown.slice(0, 5).map((category, index) => (
                <View key={category.category_id} style={styles.categoryItem}>
                  <View style={styles.categoryInfo}>
                    <View style={[styles.categoryColor, { backgroundColor: category.category_color }]} />
                    <Text style={styles.categoryName}>{category.category_name}</Text>
                  </View>
                  <View style={styles.categoryAmount}>
                    <Text style={styles.categoryAmountText}>
                      {formatCurrency(category.total_amount, user?.currency)}
                    </Text>
                    <Text style={styles.categoryPercentage}>
                      {category.percentage.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Recent Expenses */}
        {expenses.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Expenses</Text>
            <View style={styles.expenseList}>
              {expenses.slice(0, 5).map((expense) => (
                <View key={expense.id} style={styles.expenseItem}>
                  <View style={styles.expenseInfo}>
                    <View style={[styles.expenseColor, { backgroundColor: expense.category?.color || '#95a5a6' }]} />
                    <View>
                      <Text style={styles.expenseCategory}>{expense.category?.name}</Text>
                      <Text numberOfLines={1} style={styles.expenseNote}>
                        {expense.note || 'No description'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.expenseAmount}>
                    <Text style={styles.expenseAmountText}>
                      {formatCurrency(expense.amount, expense.currency)}
                    </Text>
                    <Text style={styles.expenseDate}>
                      {new Date(expense.expense_date).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.quickActionButton}>
              <Text style={styles.quickActionIcon}>➕</Text>
              <Text style={styles.quickActionText}>Add Expense</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickActionButton}>
              <Text style={styles.quickActionIcon}>📊</Text>
              <Text style={styles.quickActionText}>View Reports</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickActionButton}>
              <Text style={styles.quickActionIcon}>🎯</Text>
              <Text style={styles.quickActionText}>Set Budget</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  categoryAmount: {
    alignItems: 'flex-end',
  },
  categoryAmountText: {
    color: '#2c3e50',
    fontSize: 16,
    fontWeight: '600',
  },
  categoryColor: {
    borderRadius: 6,
    height: 12,
    marginRight: 12,
    width: 12,
  },
  categoryInfo: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
  },
  categoryItem: {
    alignItems: 'center',
    borderBottomColor: '#f1f2f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  categoryList: {
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 2,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  categoryName: {
    color: '#2c3e50',
    flex: 1,
    fontSize: 16,
  },
  categoryPercentage: {
    color: '#7f8c8d',
    fontSize: 12,
  },
  container: {
    backgroundColor: '#f8f9fa',
    flex: 1,
  },
  expenseAmount: {
    alignItems: 'flex-end',
  },
  expenseAmountText: {
    color: '#2c3e50',
    fontSize: 16,
    fontWeight: '600',
  },
  expenseCategory: {
    color: '#2c3e50',
    fontSize: 16,
    fontWeight: '500',
  },
  expenseColor: {
    borderRadius: 6,
    height: 12,
    marginRight: 12,
    width: 12,
  },
  expenseDate: {
    color: '#7f8c8d',
    fontSize: 12,
    marginTop: 2,
  },
  expenseInfo: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
  },
  expenseItem: {
    alignItems: 'center',
    borderBottomColor: '#f1f2f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  expenseList: {
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 2,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  expenseNote: {
    color: '#7f8c8d',
    fontSize: 14,
    marginTop: 2,
  },
  greeting: {
    color: '#2c3e50',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  header: {
    padding: 20,
    paddingTop: 10,
  },
  periodButton: {
    alignItems: 'center',
    backgroundColor: 'white',
    borderColor: '#e1e8ed',
    borderRadius: 20,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  periodButtonActive: {
    backgroundColor: '#3498db',
    borderColor: '#3498db',
  },
  periodButtonText: {
    color: '#7f8c8d',
    fontSize: 14,
    fontWeight: '600',
  },
  periodButtonTextActive: {
    color: 'white',
  },
  periodSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  quickActionButton: {
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 2,
    flex: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  quickActionIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quickActionText: {
    color: '#2c3e50',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    color: '#2c3e50',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  subtitle: {
    color: '#7f8c8d',
    fontSize: 16,
  },
  summaryCard: {
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 2,
    flex: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  summaryContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  summaryLabel: {
    color: '#7f8c8d',
    fontSize: 12,
    marginBottom: 4,
  },
  summaryPeriod: {
    color: '#95a5a6',
    fontSize: 10,
  },
  summaryValue: {
    color: '#2c3e50',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  summaryValueNegative: {
    color: '#e74c3c',
  },
});
