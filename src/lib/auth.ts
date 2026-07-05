// Mock auth (client-side only for demo). Replace with real API later.
import { useEffect, useState } from "react";

export type Role = "public" | "officer" | "admin";
export interface User {
  username: string;
  displayName: string;
  role: Role;
}

const KEY = "landslide_auth_user";

const ACCOUNTS: Record<string, { password: string; user: User }> = {
  officer: {
    password: "officer123",
    user: { username: "officer", displayName: "เจ้าหน้าที่เบตง", role: "officer" },
  },
  admin: {
    password: "admin123",
    user: { username: "admin", displayName: "ผู้ดูแลระบบ", role: "admin" },
  },
};

export function login(username: string, password: string): User | null {
  const acc = ACCOUNTS[username.toLowerCase()];
  if (!acc || acc.password !== password) return null;
  if (typeof window !== "undefined") {
    localStorage.setItem(KEY, JSON.stringify(acc.user));
    window.dispatchEvent(new Event("auth-change"));
  }
  return acc.user;
}

export function logout() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("auth-change"));
  }
}

export function getUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    setUser(getUser());
    const onChange = () => setUser(getUser());
    window.addEventListener("auth-change", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("auth-change", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return { user, login, logout };
}
