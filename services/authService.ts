
import { User, Transaction } from '../types';
import { saveTransaction } from './db';

const USERS_KEY = 'ga_users';
const SESSION_KEY = 'ga_session_user';

export const register = (username: string, password: string): User => {
  const usersStr = localStorage.getItem(USERS_KEY);
  const users: User[] = usersStr ? JSON.parse(usersStr) : [];

  if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error("Username already taken");
  }

  const newUser: User = {
    id: crypto.randomUUID(),
    username,
    passwordHash: btoa(password),
    credits: 20,
    createdAt: Date.now()
  };

  users.push(newUser);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
  
  // Log welcome bonus
  saveTransaction({
    id: crypto.randomUUID(),
    userId: newUser.id,
    type: 'credit',
    amount: 20,
    description: 'Welcome Bonus',
    timestamp: Date.now()
  });

  return newUser;
};

export const login = (username: string, password: string): User => {
  const usersStr = localStorage.getItem(USERS_KEY);
  const users: User[] = usersStr ? JSON.parse(usersStr) : [];

  const user = users.find(u => 
    u.username.toLowerCase() === username.toLowerCase() && 
    u.passwordHash === btoa(password)
  );

  if (!user) {
    throw new Error("Invalid username or password");
  }

  if (user.credits === undefined) {
    user.credits = 20;
    saveUserUpdate(user);
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
};

export const logout = () => {
  localStorage.removeItem(SESSION_KEY);
};

export const getCurrentUser = (): User | null => {
  const sessionStr = localStorage.getItem(SESSION_KEY);
  if (!sessionStr) return null;
  
  const user = JSON.parse(sessionStr);
  const usersStr = localStorage.getItem(USERS_KEY);
  const users: User[] = usersStr ? JSON.parse(usersStr) : [];
  const dbUser = users.find(u => u.id === user.id);
  
  return dbUser || user;
};

const saveUserUpdate = (updatedUser: User) => {
  const usersStr = localStorage.getItem(USERS_KEY);
  const users: User[] = usersStr ? JSON.parse(usersStr) : [];
  
  const index = users.findIndex(u => u.id === updatedUser.id);
  if (index !== -1) {
    users[index] = updatedUser;
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    localStorage.setItem(SESSION_KEY, JSON.stringify(updatedUser));
  }
};

export const deductCredits = (userId: string, amount: number): User => {
  const user = getCurrentUser();
  if (!user || user.id !== userId) throw new Error("User not found");
  
  if (user.credits < amount) throw new Error("Insufficient credits");
  
  const updatedUser = { ...user, credits: user.credits - amount };
  saveUserUpdate(updatedUser);
  
  // Log transaction asynchronously
  saveTransaction({
    id: crypto.randomUUID(),
    userId: user.id,
    type: 'debit',
    amount: amount,
    description: 'Generated Video Avatar',
    timestamp: Date.now()
  });

  return updatedUser;
};

export const addCredits = (userId: string, amount: number): User => {
  const user = getCurrentUser();
  if (!user || user.id !== userId) throw new Error("User not found");
  
  const updatedUser = { ...user, credits: user.credits + amount };
  saveUserUpdate(updatedUser);

  // Log transaction asynchronously
  saveTransaction({
    id: crypto.randomUUID(),
    userId: user.id,
    type: 'credit',
    amount: amount,
    description: 'Purchased Credits',
    timestamp: Date.now()
  });

  return updatedUser;
};
