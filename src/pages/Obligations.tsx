import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { Calendar, CreditCard, Home, RefreshCw, AlertCircle, Pencil, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';
import { Obligation } from '../types';

export const Obligations: React.FC = () => {
  const { obligations } = useData();
  const { user } = useAuth();
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');
  const [isAdding, setIsAdding] = useState(false);
  const [editingObId, setEditingObId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'obligations', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'obligations');
    }
  };

  const [obForm, setObForm] = useState({
    name: '',
    amount: '',
    type: 'loan' as 'loan' | 'rent' | 'subscription' | 'debt' | 'other',
    frequency: 'monthly' as 'monthly' | 'weekly' | 'quarterly' | 'once',
    nextPaymentDate: format(new Date(), 'yyyy-MM-dd'),
    status: 'active' as 'active' | 'completed' | 'overdue'
  });

  const filteredObligations = obligations.filter(ob => {
    if (filter === 'all') return true;
    return ob.status === filter;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'rent': return <Home className="w-5 h-5" />;
      case 'loan': return <CreditCard className="w-5 h-5" />;
      case 'subscription': return <RefreshCw className="w-5 h-5" />;
      default: return <AlertCircle className="w-5 h-5" />;
    }
  };

  const getFrequencyLabel = (freq: string) => {
    switch (freq) {
      case 'monthly': return 'Ежемесячно';
      case 'weekly': return 'Еженедельно';
      case 'quarterly': return 'Ежеквартально';
      case 'once': return 'Единоразово';
      default: return freq;
    }
  };

  const handleOpenAdd = () => {
    setEditingObId(null);
    setObForm({
      name: '',
      amount: '',
      type: 'loan',
      frequency: 'monthly',
      nextPaymentDate: format(new Date(), 'yyyy-MM-dd'),
      status: 'active'
    });
    setIsAdding(true);
  };

  const handleOpenEdit = (ob: Obligation) => {
    setEditingObId(ob.id);
    setObForm({
      name: ob.name,
      amount: ob.amount.toString(),
      type: ob.type,
      frequency: ob.frequency,
      nextPaymentDate: format(new Date(ob.nextPaymentDate), 'yyyy-MM-dd'),
      status: ob.status
    });
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingObId) {
        const obRef = doc(db, 'obligations', editingObId);
        await updateDoc(obRef, {
          name: obForm.name,
          amount: parseFloat(obForm.amount),
          type: obForm.type,
          frequency: obForm.frequency,
          nextPaymentDate: new Date(obForm.nextPaymentDate).toISOString(),
          status: obForm.status
        });
      } else {
        const id = uuidv4();
        const obRef = doc(collection(db, 'obligations'), id);
        await setDoc(obRef, {
          id,
          uid: user.uid,
          name: obForm.name,
          amount: parseFloat(obForm.amount),
          type: obForm.type,
          frequency: obForm.frequency,
          nextPaymentDate: new Date(obForm.nextPaymentDate).toISOString(),
          status: obForm.status,
          createdAt: new Date().toISOString()
        });
      }
      setIsAdding(false);
      setEditingObId(null);
    } catch (error) {
      handleFirestoreError(error, editingObId ? OperationType.UPDATE : OperationType.CREATE, 'obligations');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Обязательства</h1>
          <p className="text-zinc-500 mt-1">Управляйте регулярными платежами и долгами</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-zinc-100 p-1 rounded-xl w-fit">
            <button
              onClick={() => setFilter('active')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === 'active' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Активные
            </button>
            <button
              onClick={() => setFilter('completed')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === 'completed' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Завершенные
            </button>
          </div>
          <button 
            onClick={() => isAdding ? setIsAdding(false) : handleOpenAdd()}
            className="bg-zinc-900 text-white px-4 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors"
          >
            {isAdding ? 'Отмена' : 'Добавить'}
          </button>
        </div>
      </header>

      {isAdding && (
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6">
          <h2 className="text-lg font-semibold mb-4">{editingObId ? 'Редактировать обязательство' : 'Новое обязательство'}</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Название</label>
                <input 
                  type="text" 
                  required
                  value={obForm.name} 
                  onChange={e => setObForm({...obForm, name: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Сумма</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  value={obForm.amount} 
                  onChange={e => setObForm({...obForm, amount: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Тип</label>
                <select 
                  value={obForm.type} 
                  onChange={e => setObForm({...obForm, type: e.target.value as any})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="loan">Кредит/Займ</option>
                  <option value="rent">Аренда</option>
                  <option value="subscription">Подписка</option>
                  <option value="other">Другое</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Частота</label>
                <select 
                  value={obForm.frequency} 
                  onChange={e => setObForm({...obForm, frequency: e.target.value as any})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="monthly">Ежемесячно</option>
                  <option value="weekly">Еженедельно</option>
                  <option value="quarterly">Ежеквартально</option>
                  <option value="once">Единоразово</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Следующий платеж</label>
                <input 
                  type="date" 
                  required
                  value={obForm.nextPaymentDate} 
                  onChange={e => setObForm({...obForm, nextPaymentDate: e.target.value})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Статус</label>
                <select 
                  value={obForm.status} 
                  onChange={e => setObForm({...obForm, status: e.target.value as any})}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="active">Активно</option>
                  <option value="completed">Завершено</option>
                  <option value="overdue">Просрочено</option>
                </select>
              </div>
            </div>
            <button type="submit" className="bg-zinc-900 text-white px-6 py-2 rounded-xl font-medium hover:bg-zinc-800 transition-colors">
              Сохранить
            </button>
          </form>
        </div>
      )}

      {filteredObligations.length === 0 && !isAdding ? (
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-12 text-center">
          <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-zinc-400" />
          </div>
          <h3 className="text-lg font-medium text-zinc-900">Нет обязательств</h3>
          <p className="text-zinc-500 mt-1">У вас пока нет {filter === 'active' ? 'активных' : 'завершенных'} обязательств.</p>
          <p className="text-zinc-500 mt-4 text-sm">Вы можете попросить ИИ-ассистента добавить новое обязательство, например: "Добавь обязательство: Аренда 1000 ₽ ежемесячно".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredObligations.map(ob => (
            <div key={ob.id} className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-6 flex flex-col relative group">
              <div className="absolute top-4 right-4 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => handleOpenEdit(ob)}
                  className="text-zinc-400 hover:text-zinc-900"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(ob.id)}
                  className="text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-start justify-between mb-4 pr-16">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-600">
                    {getIcon(ob.type)}
                  </div>
                  <div>
                    <h3 className="font-medium text-zinc-900">{ob.name}</h3>
                    <p className="text-sm text-zinc-500 capitalize">{ob.type}</p>
                  </div>
                </div>
                <div className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  ob.status === 'active' ? 'bg-emerald-50 text-emerald-700' :
                  ob.status === 'overdue' ? 'bg-red-50 text-red-700' :
                  'bg-zinc-100 text-zinc-600'
                }`}>
                  {ob.status === 'active' ? 'Активно' : ob.status === 'overdue' ? 'Просрочено' : 'Завершено'}
                </div>
              </div>

              <div className="mt-auto pt-4 border-t border-zinc-100">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-sm text-zinc-500 mb-1">{getFrequencyLabel(ob.frequency)}</p>
                    <p className="text-2xl font-semibold text-zinc-900">{ob.amount.toLocaleString()} ₽</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500 mb-1">Следующий платеж</p>
                    <p className="text-sm font-medium text-zinc-900">
                      {format(new Date(ob.nextPaymentDate), 'd MMM yyyy', { locale: ru })}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
