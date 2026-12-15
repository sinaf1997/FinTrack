export type User = {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  currency: string;
  createdAt: string;
};
