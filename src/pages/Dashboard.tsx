import React from 'react';
import { useData } from '../contexts/DataContext';
import { format, differenceInDays, endOfMonth, isAfter, isBefore, addDays } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, MessageSquare } from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { transactions, categories, goals, obligations, budgets, loading } = useData();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-zinc-900 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const today = new Date();
  const endOfCurrentMonth = endOfMonth(today);
  const daysLeft = differenceInDays(endOfCurrentMonth, today);
  const currentMonthStr = format(today, 'yyyy-MM');

  // Calculate total balance (assuming all income - all expenses for simplicity if no accounts are set up, but let's just sum transactions)
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const currentBalance = totalIncome - totalExpense;

  // Monthly spent
  const currentMonthExpenses = transactions
    .filter(t => t.type === 'expense' && t.date.startsWith(currentMonthStr))
    .reduce((sum, t) => sum + t.amount, 0);

  // Upcoming obligations (next 7 days)
  const next7Days = addDays(today, 7);
  const upcomingObligations = obligations.filter(o => {
    if (o.status !== 'active') return false;
    const paymentDate = new Date(o.nextPaymentDate);
    return isAfter(paymentDate, today) && isBefore(paymentDate, next7Days);
  });
  const upcomingObligationsTotal = upcomingObligations.reduce((sum, o) => sum + o.amount, 0);

  // Find a budget that is heavily used
  let highestUsedBudget = null;
  let highestUsedPercentage = 0;

  budgets.filter(b => b.month === currentMonthStr).forEach(b => {
    const percentage = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
    if (percentage > highestUsedPercentage) {
      highestUsedPercentage = percentage;
      highestUsedBudget = b;
    }
  });

  const recentTransactions = transactions.slice(0, 5);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Дашборд</h1>
        <p className="text-zinc-500 mt-1">Ваш финансовый обзор</p>
      </header>
      
      {/* AI Summary Banner */}
      <div className="bg-zinc-900 text-white p-6 rounded-2xl shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-yellow-300" />
          </div>
          <div>
            <h3 className="font-medium text-lg mb-1">Сводка на сегодня</h3>
            <p className="text-zinc-300 leading-relaxed">
              Сегодня {format(today, 'd MMMM', { locale: ru })}. До конца месяца осталось {daysLeft} дней. 
              {highestUsedBudget && highestUsedPercentage > 80 ? ` Ваш бюджет исчерпан на ${Math.round(highestUsedPercentage)}%. ` : ''}
              {upcomingObligations.length > 0 ? ` Скоро платеж: ${upcomingObligations[0].name} (${upcomingObligations[0].amount} ₽). ` : ' В ближайшие 7 дней платежей не предвидится. '}
              Доступный баланс: {currentBalance.toLocaleString()} ₽.
            </p>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <h3 className="text-sm font-medium text-zinc-500 mb-2">Общий баланс</h3>
          <p className="text-3xl font-semibold text-zinc-900">{currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <h3 className="text-sm font-medium text-zinc-500 mb-2">Потрачено за месяц</h3>
          <p className="text-3xl font-semibold text-zinc-900">{currentMonthExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
          <h3 className="text-sm font-medium text-zinc-500 mb-2">Предстоящие (7 дней)</h3>
          <p className="text-3xl font-semibold text-zinc-900">{upcomingObligationsTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-zinc-100 overflow-hidden flex flex-col">
          <div className="p-6 border-b border-zinc-100 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-zinc-900">Последние операции</h2>
            <Link to="/transactions" className="text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors flex items-center gap-1">
              Все <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 flex-1 flex items-center justify-center">Пока нет транзакций.</div>
          ) : (
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse">
                <tbody>
                  {recentTransactions.map(tx => (
                    <tr key={tx.id} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50 transition-colors">
                      <td className="p-4 text-zinc-600 text-sm">{format(new Date(tx.date), 'd MMM', { locale: ru })}</td>
                      <td className="p-4 text-zinc-900 font-medium">{tx.description}</td>
                      <td className="p-4 text-zinc-500 text-sm">{categories.find(c => c.id === tx.categoryId)?.name || 'Без категории'}</td>
                      <td className={`p-4 text-right font-medium ${tx.type === 'expense' ? 'text-zinc-900' : 'text-emerald-600'}`}>
                        {tx.type === 'expense' ? '-' : '+'}{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* AI Assistant Promo */}
        <div className="bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl shadow-sm p-6 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-20">
            <MessageSquare className="w-24 h-24" />
          </div>
          <div className="relative z-10">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4 backdrop-blur-sm">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Умный помощник</h2>
            <p className="text-indigo-100 text-sm leading-relaxed mb-6">
              Добавляйте транзакции, создавайте цели и планируйте бюджет просто общаясь с ИИ-ассистентом. Он понимает текст, голос и даже фотографии чеков!
            </p>
          </div>
          <Link 
            to="/assistant" 
            className="relative z-10 bg-white text-indigo-600 px-4 py-3 rounded-xl font-medium text-center hover:bg-indigo-50 transition-colors flex items-center justify-center gap-2"
          >
            Начать чат с ИИ <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
