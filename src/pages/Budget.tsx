import React, { useState, useMemo } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { format, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ru } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { Budget as BudgetType } from '../types';
import { CategoryIcon } from '../components/CategoryIcon';

export const Budget: React.FC = () => {
  const { budgets, categories, transactions, loading } = useData();
  const { user } = useAuth();
  
  const [currentMonth, setCurrentMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [isAdding, setIsAdding] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  
  const [budgetForm, setBudgetForm] = useState({
    categoryId: '',
    limit: ''
  });

  const expenseCategories = categories.filter(c => c.type === 'expense');

  const currentMonthBudgets = useMemo(() => {
    return budgets.filter(b => b.month === currentMonth);
  }, [budgets, currentMonth]);

  const categorySpending = useMemo(() => {
    const start = startOfMonth(new Date(currentMonth + '-01'));
    const end = endOfMonth(new Date(currentMonth + '-01'));
    
    const spending: Record<string, number> = {};
    
    transactions.forEach(tx => {
      if (tx.type === 'expense' && isWithinInterval(new Date(tx.date), { start, end })) {
        spending[tx.categoryId] = (spending[tx.categoryId] || 0) + tx.amount;
      }
    });
    
    return spending;
  }, [transactions, currentMonth]);

  const handleOpenAdd = () => {
    setEditingBudgetId(null);
    setBudgetForm({
      categoryId: expenseCategories.length > 0 ? expenseCategories[0].id : '',
      limit: ''
    });
    setIsAdding(true);
  };

  const handleOpenEdit = (budget: BudgetType) => {
    setEditingBudgetId(budget.id);
    setBudgetForm({
      categoryId: budget.categoryId,
      limit: budget.limit.toString()
    });
    setIsAdding(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'budgets', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'budgets');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingBudgetId) {
        const budgetRef = doc(db, 'budgets', editingBudgetId);
        await updateDoc(budgetRef, {
          categoryId: budgetForm.categoryId,
          limit: parseFloat(budgetForm.limit),
        });
      } else {
        // Check if budget for this category and month already exists
        const existing = currentMonthBudgets.find(b => b.categoryId === budgetForm.categoryId);
        if (existing) {
          return;
        }

        const id = uuidv4();
        const budgetRef = doc(collection(db, 'budgets'), id);
        await setDoc(budgetRef, {
          id,
          uid: user.uid,
          month: currentMonth,
          categoryId: budgetForm.categoryId,
          limit: parseFloat(budgetForm.limit),
          spent: 0, // We calculate it dynamically, but keep the field as per type
          createdAt: new Date().toISOString()
        });
      }
      setIsAdding(false);
      setEditingBudgetId(null);
    } catch (error) {
      handleFirestoreError(error, editingBudgetId ? OperationType.UPDATE : OperationType.CREATE, 'budgets');
    }
  };

  const totalLimit = currentMonthBudgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = currentMonthBudgets.reduce((sum, b) => sum + (categorySpending[b.categoryId] || 0), 0);
  const totalProgress = totalLimit > 0 ? Math.min(100, (totalSpent / totalLimit) * 100) : 0;

  if (loading) return <div>Загрузка...</div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Бюджет</h1>
          <p className="text-zinc-500 mt-1">Планируйте и отслеживайте свои расходы</p>
        </div>
        <div className="flex items-center gap-4">
          <input 
            type="month" 
            value={currentMonth}
            onChange={(e) => setCurrentMonth(e.target.value)}
            className="bg-white border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
          <button 
            onClick={() => isAdding ? setIsAdding(false) : handleOpenAdd()}
            className="bg-zinc-900 text-white px-4 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors flex items-center gap-2"
          >
            {isAdding ? 'Отмена' : <><Plus className="w-4 h-4" /> Добавить</>}
          </button>
        </div>
      </header>

      {/* Total Budget Summary */}
      <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
        <h2 className="text-lg font-medium text-zinc-900 mb-4">Общий бюджет на {format(new Date(currentMonth + '-01'), 'LLLL yyyy', { locale: ru })}</h2>
        <div className="flex justify-between items-end mb-2">
          <div>
            <p className="text-3xl font-semibold text-zinc-900">{totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
            <p className="text-sm text-zinc-500">Потрачено из {totalLimit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
          </div>
          <div className="text-right">
            <p className={`text-sm font-medium ${totalSpent > totalLimit ? 'text-red-600' : 'text-emerald-600'}`}>
              {totalSpent > totalLimit ? 'Превышение на ' : 'Осталось '}
              {Math.abs(totalLimit - totalSpent).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
            </p>
          </div>
        </div>
        <div className="w-full bg-zinc-100 rounded-full h-3 mb-1 overflow-hidden">
          <div 
            className={`h-3 rounded-full ${totalSpent > totalLimit ? 'bg-red-500' : 'bg-zinc-900'}`} 
            style={{ width: `${totalProgress}%` }}
          ></div>
        </div>
        <p className="text-xs text-zinc-500 text-right">{totalProgress.toFixed(1)}%</p>
      </div>

      {isAdding && (
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h2 className="text-lg font-semibold mb-4">{editingBudgetId ? 'Редактировать бюджет' : 'Новый бюджет'}</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Категория</label>
                <select 
                  required
                  value={budgetForm.categoryId} 
                  onChange={e => setBudgetForm({...budgetForm, categoryId: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="" disabled>Выберите категорию</option>
                  {expenseCategories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Лимит (₽)</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={budgetForm.limit} 
                  onChange={e => setBudgetForm({...budgetForm, limit: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>
            <button type="submit" className="bg-zinc-900 text-white px-6 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors">
              Сохранить
            </button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {currentMonthBudgets.map(budget => {
          const category = categories.find(c => c.id === budget.categoryId);
          const spent = categorySpending[budget.categoryId] || 0;
          const progress = Math.min(100, (spent / budget.limit) * 100);
          const isOverBudget = spent > budget.limit;

          return (
            <div key={budget.id} className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6 relative group overflow-hidden">
              <div className="absolute top-4 right-4 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => handleOpenEdit(budget)}
                  className="text-zinc-400 hover:text-zinc-900"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(budget.id)}
                  className="text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <div className="flex items-center gap-3 mb-4 pr-16">
                <div className="w-10 h-10 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-600">
                  <CategoryIcon name={category?.icon || 'package'} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-medium text-zinc-900 truncate">{category?.name || 'Неизвестная категория'}</h3>
                </div>
              </div>

              <div className="flex justify-between items-end mb-2">
                <p className={`text-lg font-semibold ${isOverBudget ? 'text-red-600' : 'text-zinc-900'}`}>
                  {spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                </p>
                <p className="text-sm text-zinc-500">из {budget.limit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
              </div>
              
              <div className="w-full bg-zinc-100 rounded-full h-2 mb-1 overflow-hidden">
                <div 
                  className={`h-2 rounded-full ${isOverBudget ? 'bg-red-500' : 'bg-zinc-900'}`} 
                  style={{ width: `${Math.min(100, progress)}%` }}
                ></div>
              </div>
              <p className="text-xs text-zinc-500 text-right">{progress.toFixed(1)}%</p>
            </div>
          );
        })}
        
        {currentMonthBudgets.length === 0 && !isAdding && (
          <div className="col-span-full p-12 text-center text-zinc-500 bg-white rounded-2xl shadow-sm border border-zinc-100">
            В этом месяце еще нет бюджетов. Нажмите "Добавить", чтобы создать бюджет для категории.
          </div>
        )}
      </div>
    </div>
  );
};
