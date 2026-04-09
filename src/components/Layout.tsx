import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Receipt, PieChart, Target, CalendarClock, LineChart, MessageSquare, LogOut, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';

export const Layout: React.FC = () => {
  const { logOut, userProfile } = useAuth();
  const { dataError } = useData();

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: 'Дашборд' },
    { to: '/transactions', icon: Receipt, label: 'Транзакции' },
    { to: '/budget', icon: PieChart, label: 'Бюджет' },
    { to: '/goals', icon: Target, label: 'Цели' },
    { to: '/obligations', icon: CalendarClock, label: 'Обязательства' },
    { to: '/analytics', icon: LineChart, label: 'Аналитика' },
    { to: '/assistant', icon: MessageSquare, label: 'ИИ Ассистент' },
  ];

  return (
    <div className="h-[100dvh] w-full bg-zinc-50 flex overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-zinc-200 flex-col hidden md:flex shrink-0">
        <div className="p-6">
          <h1 className="text-xl font-semibold text-zinc-900 flex items-center gap-2">
            <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">ИИ</span>
            </div>
            Советник
          </h1>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-zinc-200 shrink-0">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-600 font-medium">
              {userProfile?.name?.charAt(0) || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-zinc-900 truncate">{userProfile?.name}</p>
            </div>
            <button onClick={logOut} className="text-zinc-400 hover:text-zinc-600" title="Выйти">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 flex flex-col overflow-y-auto relative">
        <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col min-h-0">
          {dataError && (
            <div className="mb-6 bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl flex items-start gap-3 shrink-0">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium">Ошибка синхронизации данных</h3>
                <p className="text-sm mt-1 opacity-90">{dataError}</p>
              </div>
            </div>
          )}
          <Outlet />
        </div>
      </main>
      
      {/* Mobile Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 flex justify-around p-2 z-50">
         {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center p-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'text-zinc-900'
                    : 'text-zinc-500'
                }`
              }
            >
              <item.icon className="w-6 h-6 mb-1" />
              <span className="sr-only">{item.label}</span>
            </NavLink>
          ))}
      </nav>
    </div>
  );
};
