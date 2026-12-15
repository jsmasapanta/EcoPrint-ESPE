// URL del backend. Para probar en tu celular usa la IP de tu PC, ej. http://192.168.1.20:3000
// En producción: la URL de Railway/Azure. Se configura en el archivo .env (EXPO_PUBLIC_API_URL).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

let authToken: string | null = null;
export const setAuthToken = (t: string | null) => {
  authToken = t;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: any,
  ) {
    super(message);
  }
}

/** Se llama cuando el servidor responde 401 (token vencido o cuenta eliminada) */
let onUnauthorized: (() => void) | null = null;
export const setOnUnauthorized = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export async function api<T = any>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join('\n') : data?.message;
    throw new ApiError(msg ?? 'Ocurrió un error', res.status);
  }
  return data as T;
}

// ---- Tipos que devuelve el backend ----
export type Role = 'USER' | 'OPERATOR' | 'ADMIN';
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  points: number;
  cedula: string | null;
  phone: string | null;
  altEmail: string | null;
  career: string | null;
  level: number | null;
  photo: string | null;
  createdAt: string;
}
export interface Options {
  careers: string[];
  levels: number[];
  emailDomain: string;
}
export interface RecyclingStatus {
  todayCount: number;
  dailyLimit: number;
  remaining: number;
  blocked: boolean;
  unlocksAt: string;
  cooldownLeft: number;
  pointsPerBottle: number;
  totalBottles: number;
}
export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  progress: number;
  goal: number;
  unlocked: boolean;
}
export interface Achievements {
  streak: { current: number; best: number; recycledToday: boolean };
  achievements: Achievement[];
}
export interface Impact {
  bottles: number;
  kgPet: number;
  kgCo2: number;
  students?: number;
  greenPoints?: number;
}
export interface Notification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
export interface GreenPoint {
  id: string;
  name: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  kioskKey?: string;
  bottles?: number;
  monthBottles?: number;
  photoUrl?: string | null;
  opensAt?: string | null;
  closesAt?: string | null;
  fullSince?: string | null;
  active?: boolean;
}
export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  dimensions: string;
  price: number;
  colors: string[];
  sizes: string[];
  pointsCost: number | null;
  stock: number;
  active?: boolean;
}
export interface Order {
  id: string;
  color: string;
  size: string;
  total: number;
  discount: number;
  pointsSpent: number;
  notes?: string | null;
  status: string;
  createdAt: string;
  product: Product;
}
export interface Reward {
  id: string;
  name: string;
  description: string;
  type: 'DESCUENTO_PORCENTAJE' | 'CUPON';
  value: number;
  cost: number;
  stock: number;
}
export interface Redemption {
  id: string;
  code: string;
  used: boolean;
  createdAt: string;
  reward: Reward;
}
export interface RecyclingRecord {
  id: string;
  points: number;
  createdAt: string;
  greenPoint: { name: string; location: string };
}
