import React from 'react';
import { useData } from '../contexts/DataContext';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

export const Analytics: React.FC = () => {
  const { transactions, categories, goals, obligations, budgets, loading } = useData();

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-zinc-900 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const currentMonthStr = format(new Date(), 'yyyy-MM');

  // Income vs Expense (All time)
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  
  const incomeExpensePieData = [
    { name: 'Доходы', value: totalIncome, color: '#10b981' },
    { name: 'Расходы', value: totalExpense, color: '#ef4444' }
  ].filter(d => d.value > 0);

  // Expenses by Category (All time)
  const expenses = transactions.filter(t => t.type === 'expense');
  
  const expensesByCategory = expenses.reduce((acc, tx) => {
    const category = categories.find(c => c.id === tx.categoryId);
    const catName = category ? category.name : 'Без категории';
    const color = category ? category.color : '#9ca3af';
    
    if (!acc[catName]) {
      acc[catName] = { name: catName, value: 0, color };
    }
    acc[catName].value += tx.amount;
    return acc;
  }, {} as Record<string, { name: string, value: number, color: string }>);

  const pieData = Object.values(expensesByCategory).sort((a, b) => b.value - a.value);

  // Budget Summary
  const currentMonthBudgets = budgets.filter(b => b.month === currentMonthStr);
  const totalBudgetLimit = currentMonthBudgets.reduce((sum, b) => sum + (Number(b.limit) || 0), 0);
  
  const currentMonthExpenses = transactions.filter(tx => 
    tx.type === 'expense' && 
    tx.date && 
    tx.date.startsWith(currentMonthStr)
  );

  const totalBudgetSpent = currentMonthBudgets.reduce((sum, b) => {
    const categoryExpenses = currentMonthExpenses
      .filter(tx => tx.categoryId === b.categoryId)
      .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
    return sum + categoryExpenses;
  }, 0);
  const budgetProgress = totalBudgetLimit > 0 ? Math.min(100, (totalBudgetSpent / totalBudgetLimit) * 100) : 0;

  // Obligations Summary
  const activeObligations = obligations.filter(o => o.status === 'active');
  const totalObligationsAmount = activeObligations.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);

  // Goals Summary
  const activeGoals = goals.filter(g => g.status === 'active');
  const totalGoalsTarget = activeGoals.reduce((sum, g) => sum + (Number(g.targetAmount) || 0), 0);
  const totalGoalsCurrent = activeGoals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0);
  const goalsProgress = totalGoalsTarget > 0 ? Math.min(100, (totalGoalsCurrent / totalGoalsTarget) * 100) : 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Аналитика</h1>
        <p className="text-zinc-500 mt-1">Детальный анализ ваших финансов</p>
      </header>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expense Pie Chart */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6 flex flex-col">
          <h3 className="text-lg font-semibold text-zinc-900 mb-6">Доходы и Расходы</h3>
          {incomeExpensePieData.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 flex-1 flex items-center justify-center">Нет данных для отображения.</div>
          ) : (
            <div className="min-h-[320px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={incomeExpensePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={110}
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="name"
                  >
                    {incomeExpensePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => `${value.toLocaleString()} ₽`}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Expenses Pie Chart */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6 flex flex-col">
          <h3 className="text-lg font-semibold text-zinc-900 mb-6">Расходы по категориям</h3>
          {pieData.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 flex-1 flex items-center justify-center">Еще нет расходов для отображения.</div>
          ) : (
            <div className="min-h-[320px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={110}
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="name"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => `${value.toLocaleString()} ₽`}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Budget Summary */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h3 className="text-lg font-semibold text-zinc-900 mb-4">Бюджет</h3>
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-sm text-zinc-500">Потрачено</p>
              <p className="text-2xl font-semibold text-zinc-900">{totalBudgetSpent.toLocaleString()} ₽</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-zinc-500">Лимит</p>
              <p className="text-lg font-medium text-zinc-700">{totalBudgetLimit.toLocaleString()} ₽</p>
            </div>
          </div>
          <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
            <div 
              className={`h-2.5 rounded-full ${budgetProgress > 90 ? 'bg-red-500' : budgetProgress > 75 ? 'bg-yellow-500' : 'bg-emerald-500'}`} 
              style={{ width: `${budgetProgress}%` }}
            ></div>
          </div>
        </div>

        {/* Goals Summary */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h3 className="text-lg font-semibold text-zinc-900 mb-4">Цели</h3>
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-sm text-zinc-500">Накоплено</p>
              <p className="text-2xl font-semibold text-zinc-900">{totalGoalsCurrent.toLocaleString()} ₽</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-zinc-500">Цель</p>
              <p className="text-lg font-medium text-zinc-700">{totalGoalsTarget.toLocaleString()} ₽</p>
            </div>
          </div>
          <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden">
            <div 
              className="bg-indigo-500 h-2.5 rounded-full" 
              style={{ width: `${goalsProgress}%` }}
            ></div>
          </div>
        </div>

        {/* Obligations Summary */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h3 className="text-lg font-semibold text-zinc-900 mb-4">Обязательства</h3>
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-zinc-500">Активных</p>
              <p className="text-2xl font-semibold text-zinc-900">{activeObligations.length}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-zinc-500">Сумма платежей</p>
              <p className="text-2xl font-semibold text-zinc-900">{totalObligationsAmount.toLocaleString()} ₽</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

