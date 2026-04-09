import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';
import { Pencil, Trash2 } from 'lucide-react';
import { Transaction } from '../types';
import { CategoryIcon } from '../components/CategoryIcon';

export const Transactions: React.FC = () => {
  const { transactions, categories, loading } = useData();
  const { user } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  
  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'transactions');
    }
  };

  const [txForm, setTxForm] = useState({
    amount: '',
    type: 'expense' as 'income' | 'expense' | 'transfer',
    description: '',
    categoryId: '',
    date: format(new Date(), 'yyyy-MM-dd')
  });

  const handleOpenAdd = () => {
    setEditingTxId(null);
    setTxForm({ amount: '', type: 'expense', description: '', categoryId: '', date: format(new Date(), 'yyyy-MM-dd') });
    setIsAdding(true);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTxId(tx.id);
    setTxForm({
      amount: tx.amount.toString(),
      type: tx.type,
      description: tx.description,
      categoryId: tx.categoryId,
      date: format(new Date(tx.date), 'yyyy-MM-dd')
    });
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingTxId) {
        const txRef = doc(db, 'transactions', editingTxId);
        await updateDoc(txRef, {
          date: new Date(txForm.date).toISOString(),
          amount: parseFloat(txForm.amount),
          type: txForm.type,
          categoryId: txForm.categoryId || 'uncategorized',
          description: txForm.description,
        });
      } else {
        const id = uuidv4();
        const txRef = doc(collection(db, 'transactions'), id);
        await setDoc(txRef, {
          id,
          uid: user.uid,
          date: new Date(txForm.date).toISOString(),
          amount: parseFloat(txForm.amount),
          type: txForm.type,
          categoryId: txForm.categoryId || 'uncategorized',
          accountId: 'default', // Simplification
          description: txForm.description,
          source: 'manual',
          createdAt: new Date().toISOString()
        });
      }
      setIsAdding(false);
      setEditingTxId(null);
      setTxForm({ amount: '', type: 'expense', description: '', categoryId: '', date: format(new Date(), 'yyyy-MM-dd') });
    } catch (error) {
      handleFirestoreError(error, editingTxId ? OperationType.UPDATE : OperationType.CREATE, 'transactions');
    }
  };

  if (loading) return <div>Загрузка...</div>;

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Транзакции</h1>
          <p className="text-zinc-500 mt-1">Управляйте своими доходами и расходами</p>
        </div>
        <button 
          onClick={() => isAdding ? setIsAdding(false) : handleOpenAdd()}
          className="bg-zinc-900 text-white px-4 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors"
        >
          {isAdding ? 'Отмена' : 'Добавить транзакцию'}
        </button>
      </header>

      {isAdding && (
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h2 className="text-lg font-semibold mb-4">{editingTxId ? 'Редактировать транзакцию' : 'Новая транзакция'}</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Тип</label>
                <select 
                  value={txForm.type} 
                  onChange={e => setTxForm({...txForm, type: e.target.value as any})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="expense">Расход</option>
                  <option value="income">Доход</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Сумма</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={txForm.amount} 
                  onChange={e => setTxForm({...txForm, amount: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Дата</label>
                <input 
                  type="date" 
                  required
                  value={txForm.date} 
                  onChange={e => setTxForm({...txForm, date: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Описание</label>
                <input 
                  type="text" 
                  required
                  value={txForm.description} 
                  onChange={e => setTxForm({...txForm, description: e.target.value})}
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

      <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 overflow-hidden">
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">Пока нет транзакций.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-100 text-sm font-medium text-zinc-500">
                <th className="p-4 font-medium">Дата</th>
                <th className="p-4 font-medium">Описание</th>
                <th className="p-4 font-medium">Категория</th>
                <th className="p-4 font-medium text-right">Сумма</th>
                <th className="p-4 font-medium w-10"></th>
              </tr>
            </thead>
            <tbody>
              {transactions.map(tx => (
                <tr key={tx.id} className="border-b border-zinc-50 hover:bg-zinc-50 transition-colors group">
                  <td className="p-4 text-zinc-600">{format(new Date(tx.date), 'd MMM yyyy', { locale: ru })}</td>
                  <td className="p-4 text-zinc-900 font-medium">{tx.description}</td>
                  <td className="p-4 text-zinc-500">
                    <div className="flex items-center gap-2">
                      <CategoryIcon name={categories.find(c => c.id === tx.categoryId)?.icon || 'package'} className="w-4 h-4" />
                      {categories.find(c => c.id === tx.categoryId)?.name || 'Без категории'}
                    </div>
                  </td>
                  <td className={`p-4 text-right font-medium ${tx.type === 'expense' ? 'text-zinc-900' : 'text-emerald-600'}`}>
                    {tx.type === 'expense' ? '-' : '+'}{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleOpenEdit(tx)}
                        className="text-zinc-400 hover:text-zinc-900"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(tx.id)}
                        className="text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
