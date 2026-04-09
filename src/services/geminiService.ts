import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';
import { Transaction, Goal, Obligation, Budget, Account, Category } from '../types';
import { getSystemInstruction, AI_MODEL } from '../prompts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface FinancialContext {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  obligations: Obligation[];
  budgets: Budget[];
}

const addTransactionDeclaration: FunctionDeclaration = {
  name: "addTransaction",
  description: "Добавить новую транзакцию (доход или расход) в финансовые записи пользователя.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      amount: { type: Type.NUMBER, description: "Сумма транзакции." },
      type: { type: Type.STRING, description: "Тип транзакции: 'income' (доход) или 'expense' (расход)." },
      description: { type: Type.STRING, description: "Краткое описание транзакции." },
      date: { type: Type.STRING, description: "Дата транзакции в формате ISO (например, '2023-10-25')." },
      categoryId: { type: Type.STRING, description: "Опциональный ID категории. Используйте 'uncategorized', если неизвестно." }
    },
    required: ["amount", "type", "description", "date"]
  }
};

const addGoalDeclaration: FunctionDeclaration = {
  name: "addGoal",
  description: "Добавить новую финансовую цель для пользователя.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "Название цели." },
      targetAmount: { type: Type.NUMBER, description: "Целевая сумма для накопления." },
      targetDate: { type: Type.STRING, description: "Целевая дата в формате ISO." },
      monthlyContribution: { type: Type.NUMBER, description: "Планируемый ежемесячный взнос." },
      currentAmount: { type: Type.NUMBER, description: "Уже накопленная сумма (опционально)." }
    },
    required: ["name", "targetAmount", "targetDate", "monthlyContribution"]
  }
};

const addObligationDeclaration: FunctionDeclaration = {
  name: "addObligation",
  description: "Добавить новое финансовое обязательство (например, аренда, кредит, подписка).",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "Название обязательства (например, 'Аренда квартиры')." },
      type: { type: Type.STRING, description: "Тип: 'rent', 'loan', 'subscription', 'debt', 'other'." },
      amount: { type: Type.NUMBER, description: "Сумма платежа." },
      frequency: { type: Type.STRING, description: "Частота: 'monthly', 'weekly', 'quarterly', 'once'." },
      nextPaymentDate: { type: Type.STRING, description: "Дата следующего платежа в формате ISO." }
    },
    required: ["name", "type", "amount", "frequency", "nextPaymentDate"]
  }
};

const addBudgetDeclaration: FunctionDeclaration = {
  name: "addBudget",
  description: "Добавить или обновить бюджет для категории на определенный месяц.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      categoryId: { type: Type.STRING, description: "ID категории (например, 'cat-food')." },
      limit: { type: Type.NUMBER, description: "Лимит бюджета." },
      month: { type: Type.STRING, description: "Месяц в формате YYYY-MM (например, '2023-10')." }
    },
    required: ["categoryId", "limit", "month"]
  }
};

export const askAssistant = async (
  message: string,
  context: FinancialContext,
  uid: string,
  history: { role: 'user' | 'model'; parts: any[] }[] = [],
  attachments: { data: string; mimeType: string }[] = []
) => {
  try {
    const balance = context.accounts.reduce((sum, acc) => sum + acc.balance, 0);
    const currency = context.accounts[0]?.currency || 'RUB';
    const recentTransactions = context.transactions.slice(0, 30);
    const currentDate = new Date().toISOString();

    const contextString = `[ФИНАНСОВЫЙ КОНТЕКСТ ПОЛЬЗОВАТЕЛЯ]
- Текущая дата: ${currentDate}
- Текущий баланс: ${balance} ${currency}
- Транзакции за последние 30 дней: ${JSON.stringify(recentTransactions)}
- Активные цели: ${JSON.stringify(context.goals)}
- Обязательства: ${JSON.stringify(context.obligations)}
- Бюджеты по категориям: ${JSON.stringify(context.budgets)}
[КОНЕЦ КОНТЕКСТА]`;

    const systemInstruction = getSystemInstruction(contextString);

    const userParts: any[] = [{ text: message }];
    
    if (attachments && attachments.length > 0) {
      attachments.forEach(att => {
        userParts.push({
          inlineData: {
            data: att.data,
            mimeType: att.mimeType
          }
        });
      });
    }

    const contents: any[] = [
      ...history,
      {
        role: 'user',
        parts: userParts
      }
    ];

    let response = await ai.models.generateContent({
      model: AI_MODEL,
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
        tools: [{ functionDeclarations: [addTransactionDeclaration, addGoalDeclaration, addObligationDeclaration, addBudgetDeclaration] }],
      }
    });

    if (response.functionCalls && response.functionCalls.length > 0) {
      // Append the model's response to contents
      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const functionResponses = [];
      for (const call of response.functionCalls) {
        try {
          if (call.name === 'addTransaction') {
            const args = call.args as any;
            const id = uuidv4();
            const txRef = doc(collection(db, 'transactions'), id);
            
            // Robust parsing
            const type = (args.type === 'income' || args.type === 'доход') ? 'income' : 'expense';
            const amount = Math.abs(parseFloat(args.amount)) || 0;
            let dateStr = new Date().toISOString();
            try { if (args.date) dateStr = new Date(args.date).toISOString(); } catch (e) {}
            
            let resolvedCategoryId = 'uncategorized';
            const inputCat = args.categoryId || args.category;
            if (inputCat) {
              const found = context.categories.find(c => c.id === inputCat || c.name.toLowerCase() === inputCat.toLowerCase());
              if (found) resolvedCategoryId = found.id;
            }

            await setDoc(txRef, {
              id,
              uid,
              date: dateStr,
              amount,
              type,
              categoryId: resolvedCategoryId,
              accountId: 'default',
              description: args.description || 'Транзакция от ИИ',
              source: 'manual',
              createdAt: new Date().toISOString()
            });
            functionResponses.push({
              functionResponse: {
                name: call.name,
                response: { result: "Транзакция успешно добавлена." },
                id: call.id
              }
            });
          } else if (call.name === 'addGoal') {
            const args = call.args as any;
            const id = uuidv4();
            const goalRef = doc(collection(db, 'goals'), id);
            
            let targetDateStr = new Date(Date.now() + 31536000000).toISOString(); // +1 year default
            try { if (args.targetDate) targetDateStr = new Date(args.targetDate).toISOString(); } catch (e) {}
            
            await setDoc(goalRef, {
              id,
              uid,
              name: args.name || 'Новая цель',
              targetAmount: Math.abs(parseFloat(args.targetAmount)) || 1000,
              currentAmount: Math.abs(parseFloat(args.currentAmount)) || 0,
              targetDate: targetDateStr,
              monthlyContribution: Math.abs(parseFloat(args.monthlyContribution)) || 0,
              autoTransfer: false,
              priority: 1,
              status: 'active',
              createdAt: new Date().toISOString()
            });
            functionResponses.push({
              functionResponse: {
                name: call.name,
                response: { result: "Цель успешно добавлена." },
                id: call.id
              }
            });
          } else if (call.name === 'addObligation') {
            const args = call.args as any;
            const id = uuidv4();
            const obligationRef = doc(collection(db, 'obligations'), id);
            
            let nextPaymentDateStr = new Date().toISOString();
            try { if (args.nextPaymentDate) nextPaymentDateStr = new Date(args.nextPaymentDate).toISOString(); } catch (e) {}
            
            const validTypes = ['rent', 'loan', 'subscription', 'debt', 'other'];
            const type = validTypes.includes(args.type) ? args.type : 'other';
            
            const validFreqs = ['monthly', 'weekly', 'quarterly', 'once'];
            const frequency = validFreqs.includes(args.frequency) ? args.frequency : 'monthly';
            
            await setDoc(obligationRef, {
              id,
              uid,
              name: args.name || 'Новое обязательство',
              type,
              amount: Math.abs(parseFloat(args.amount)) || 0,
              frequency,
              nextPaymentDate: nextPaymentDateStr,
              accountId: 'default',
              status: 'active',
              createdAt: new Date().toISOString()
            });
            functionResponses.push({
              functionResponse: {
                name: call.name,
                response: { result: "Обязательство успешно добавлено." },
                id: call.id
              }
            });
          } else if (call.name === 'addBudget') {
            const args = call.args as any;
            const month = args.month || new Date().toISOString().slice(0, 7);
            
            let resolvedCategoryId = 'uncategorized';
            const inputCat = args.categoryId || args.category;
            if (inputCat) {
              const found = context.categories.find(c => c.id === inputCat || c.name.toLowerCase() === inputCat.toLowerCase());
              if (found) resolvedCategoryId = found.id;
            }

            const existingBudget = context.budgets.find(b => b.categoryId === resolvedCategoryId && b.month === month);
            const id = existingBudget ? existingBudget.id : uuidv4();
            const budgetRef = doc(collection(db, 'budgets'), id);
            
            await setDoc(budgetRef, {
              id,
              uid,
              categoryId: resolvedCategoryId,
              limit: Math.abs(parseFloat(args.limit)) || 0,
              month,
              spent: existingBudget ? existingBudget.spent : 0,
              createdAt: existingBudget ? existingBudget.createdAt : new Date().toISOString()
            });
            functionResponses.push({
              functionResponse: {
                name: call.name,
                response: { result: "Бюджет успешно сохранен." },
                id: call.id
              }
            });
          }
        } catch (err) {
          console.error("Error executing function call", err);
          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: { error: "Не удалось выполнить функцию." },
              id: call.id
            }
          });
        }
      }

      contents.push({
        role: 'user',
        parts: functionResponses
      });

      response = await ai.models.generateContent({
        model: AI_MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
          tools: [{ functionDeclarations: [addTransactionDeclaration, addGoalDeclaration, addObligationDeclaration, addBudgetDeclaration] }],
        }
      });
    }

    return response.text;
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    throw new Error('Failed to get a response from the AI assistant.');
  }
};
