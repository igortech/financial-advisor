import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './AuthContext';
import { Account, Category, Transaction, Goal, Obligation, Budget } from '../types';
import { DEFAULT_CATEGORIES } from '../constants';

interface DataContextType {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  obligations: Obligation[];
  budgets: Budget[];
  loading: boolean;
  dataError: string | null;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [obligations, setObligations] = useState<Obligation[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setAccounts([]);
      setCategories([]);
      setTransactions([]);
      setGoals([]);
      setObligations([]);
      setBudgets([]);
      setLoading(false);
      setDataError(null);
      return;
    }

    setLoading(true);
    setDataError(null);
    const uid = user.uid;

    let loadedCount = 0;
    const totalCollections = 6;

    const checkLoaded = () => {
      loadedCount++;
      if (loadedCount === totalCollections) {
        setLoading(false);
      }
    };

    const handleError = (error: unknown, type: OperationType, path: string) => {
      console.error(`Error loading ${path}:`, error);
      setDataError(`Failed to load ${path}. Please check your permissions.`);
      checkLoaded(); // Ensure we don't get stuck loading
      // We don't throw here to avoid crashing the app
    };

    const unsubAccounts = onSnapshot(query(collection(db, 'accounts'), where('uid', '==', uid)), (snapshot) => {
      setAccounts(snapshot.docs.map(doc => doc.data() as Account));
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'accounts'));

    const unsubCategories = onSnapshot(query(collection(db, 'categories'), where('uid', '==', uid)), (snapshot) => {
      const loadedCategories = snapshot.docs.map(doc => doc.data() as Category);
      setCategories(loadedCategories.length > 0 ? loadedCategories : DEFAULT_CATEGORIES);
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'categories'));

    const unsubTransactions = onSnapshot(query(collection(db, 'transactions'), where('uid', '==', uid)), (snapshot) => {
      setTransactions(snapshot.docs.map(doc => doc.data() as Transaction).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'transactions'));

    const unsubGoals = onSnapshot(query(collection(db, 'goals'), where('uid', '==', uid)), (snapshot) => {
      setGoals(snapshot.docs.map(doc => doc.data() as Goal));
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'goals'));

    const unsubObligations = onSnapshot(query(collection(db, 'obligations'), where('uid', '==', uid)), (snapshot) => {
      setObligations(snapshot.docs.map(doc => doc.data() as Obligation));
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'obligations'));

    const unsubBudgets = onSnapshot(query(collection(db, 'budgets'), where('uid', '==', uid)), (snapshot) => {
      setBudgets(snapshot.docs.map(doc => doc.data() as Budget));
      checkLoaded();
    }, (error) => handleError(error, OperationType.LIST, 'budgets'));

    return () => {
      unsubAccounts();
      unsubCategories();
      unsubTransactions();
      unsubGoals();
      unsubObligations();
      unsubBudgets();
    };
  }, [user]);

  return (
    <DataContext.Provider value={{ accounts, categories, transactions, goals, obligations, budgets, loading, dataError }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
