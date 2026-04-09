import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';
import { Pencil, Trash2 } from 'lucide-react';
import { Goal } from '../types';

export const Goals: React.FC = () => {
  const { goals, loading } = useData();
  const { user } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'goals', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'goals');
    }
  };

  const [goalForm, setGoalForm] = useState({
    name: '',
    targetAmount: '',
    currentAmount: '0',
    targetDate: format(new Date(new Date().setFullYear(new Date().getFullYear() + 1)), 'yyyy-MM-dd'),
    monthlyContribution: '',
  });

  const handleOpenAdd = () => {
    setEditingGoalId(null);
    setGoalForm({
      name: '',
      targetAmount: '',
      currentAmount: '0',
      targetDate: format(new Date(new Date().setFullYear(new Date().getFullYear() + 1)), 'yyyy-MM-dd'),
      monthlyContribution: '',
    });
    setIsAdding(true);
  };

  const handleOpenEdit = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setGoalForm({
      name: goal.name,
      targetAmount: goal.targetAmount.toString(),
      currentAmount: goal.currentAmount.toString(),
      targetDate: format(new Date(goal.targetDate), 'yyyy-MM-dd'),
      monthlyContribution: goal.monthlyContribution.toString(),
    });
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingGoalId) {
        const goalRef = doc(db, 'goals', editingGoalId);
        await updateDoc(goalRef, {
          name: goalForm.name,
          targetAmount: parseFloat(goalForm.targetAmount),
          currentAmount: parseFloat(goalForm.currentAmount),
          targetDate: new Date(goalForm.targetDate).toISOString(),
          monthlyContribution: parseFloat(goalForm.monthlyContribution),
        });
      } else {
        const id = uuidv4();
        const goalRef = doc(collection(db, 'goals'), id);
        await setDoc(goalRef, {
          id,
          uid: user.uid,
          name: goalForm.name,
          targetAmount: parseFloat(goalForm.targetAmount),
          currentAmount: parseFloat(goalForm.currentAmount),
          targetDate: new Date(goalForm.targetDate).toISOString(),
          monthlyContribution: parseFloat(goalForm.monthlyContribution),
          autoTransfer: false,
          priority: 1,
          status: 'active',
          createdAt: new Date().toISOString()
        });
      }
      setIsAdding(false);
      setEditingGoalId(null);
      setGoalForm({ name: '', targetAmount: '', currentAmount: '0', targetDate: format(new Date(new Date().setFullYear(new Date().getFullYear() + 1)), 'yyyy-MM-dd'), monthlyContribution: '' });
    } catch (error) {
      handleFirestoreError(error, editingGoalId ? OperationType.UPDATE : OperationType.CREATE, 'goals');
    }
  };

  if (loading) return <div>Загрузка...</div>;

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Цели</h1>
          <p className="text-zinc-500 mt-1">Отслеживайте свои финансовые цели</p>
        </div>
        <button 
          onClick={() => isAdding ? setIsAdding(false) : handleOpenAdd()}
          className="bg-zinc-900 text-white px-4 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors"
        >
          {isAdding ? 'Отмена' : 'Добавить цель'}
        </button>
      </header>

      {isAdding && (
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h2 className="text-lg font-semibold mb-4">{editingGoalId ? 'Редактировать цель' : 'Новая цель'}</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Название цели</label>
                <input 
                  type="text" 
                  required
                  value={goalForm.name} 
                  onChange={e => setGoalForm({...goalForm, name: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Целевая сумма</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={goalForm.targetAmount} 
                  onChange={e => setGoalForm({...goalForm, targetAmount: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Уже накоплено</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={goalForm.currentAmount} 
                  onChange={e => setGoalForm({...goalForm, currentAmount: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Целевая дата</label>
                <input 
                  type="date" 
                  required
                  value={goalForm.targetDate} 
                  onChange={e => setGoalForm({...goalForm, targetDate: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Ежемесячный взнос</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={goalForm.monthlyContribution} 
                  onChange={e => setGoalForm({...goalForm, monthlyContribution: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>
            <button type="submit" className="bg-zinc-900 text-white px-6 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors">
              Сохранить цель
            </button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {goals.map(goal => {
          const progress = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
          return (
            <div key={goal.id} className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6 relative group">
              <div className="absolute top-4 right-4 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => handleOpenEdit(goal)}
                  className="text-zinc-400 hover:text-zinc-900"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(goal.id)}
                  className="text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex justify-between items-start mb-4 pr-16">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900">{goal.name}</h3>
                  <p className="text-sm text-zinc-500">Цель: {format(new Date(goal.targetDate), 'MMM yyyy', { locale: ru })}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold text-zinc-900">{goal.currentAmount.toLocaleString()} ₽</p>
                  <p className="text-sm text-zinc-500">из {goal.targetAmount.toLocaleString()} ₽</p>
                </div>
              </div>
              <div className="w-full bg-zinc-100 rounded-full h-2.5 mb-2">
                <div className="bg-zinc-900 h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
              </div>
              <p className="text-xs text-zinc-500 text-right">{progress.toFixed(1)}%</p>
            </div>
          );
        })}
        {goals.length === 0 && !isAdding && (
          <div className="col-span-full p-8 text-center text-zinc-500 bg-white rounded-2xl shadow-sm border border-zinc-100">
            Пока нет целей.
          </div>
        )}
      </div>
    </div>
  );
};
