import { Category } from './types';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-food', uid: 'default', name: 'Продукты', type: 'expense', color: '#ef4444', icon: 'shopping-cart', createdAt: new Date().toISOString() },
  { id: 'cat-transport', uid: 'default', name: 'Транспорт', type: 'expense', color: '#3b82f6', icon: 'car', createdAt: new Date().toISOString() },
  { id: 'cat-housing', uid: 'default', name: 'Жилье', type: 'expense', color: '#10b981', icon: 'home', createdAt: new Date().toISOString() },
  { id: 'cat-entertainment', uid: 'default', name: 'Развлечения', type: 'expense', color: '#8b5cf6', icon: 'film', createdAt: new Date().toISOString() },
  { id: 'cat-health', uid: 'default', name: 'Здоровье', type: 'expense', color: '#f59e0b', icon: 'heart', createdAt: new Date().toISOString() },
  { id: 'cat-salary', uid: 'default', name: 'Зарплата', type: 'income', color: '#10b981', icon: 'briefcase', createdAt: new Date().toISOString() },
  { id: 'cat-other', uid: 'default', name: 'Прочее', type: 'expense', color: '#6b7280', icon: 'more-horizontal', createdAt: new Date().toISOString() }
];
