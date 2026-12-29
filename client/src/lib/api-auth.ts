"use client";

import { authClient } from "@/lib/auth-client";

export const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
export const JWT_STORAGE_KEY = "krishihaat_jwt";
export const JWT_CHANGE_EVENT = "krishihaat:jwt-change";

export function storeJwt(token: string) {
  sessionStorage.setItem(JWT_STORAGE_KEY, token);
  window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
}

export async function refreshJwtToken(): Promise<string | null> {
  try {
    const { data, error } = await authClient.$fetch<{ token?: string }>("/token", {
      method: "GET",
    });
    if (error || !data?.token?.trim()) return null;
    const token = data.token;
    storeJwt(token);
    return token;
  } catch {
    return null;
  }
}

export async function resolveJwtToken(): Promise<string | null> {
  const existing = sessionStorage.getItem(JWT_STORAGE_KEY)?.trim();
  if (existing) return existing;
  return refreshJwtToken();
}

type AuthFetchOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
};

export async function fetchWithAuth(
  url: string,
  options: AuthFetchOptions = {}
): Promise<{ response: Response | null; unauthorized: boolean }> {
  const method = options.method ?? "GET";
  let token = await resolveJwtToken();
  if (!token) return { response: null, unauthorized: true };

  const request = (jwt: string) =>
    fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${jwt}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      cache: "no-store",
    });

  let response = await request(token);
  if (response.status === 401) {
    const refreshed = await refreshJwtToken();
    if (!refreshed) return { response: null, unauthorized: true };
    token = refreshed;
    response = await request(token);
    if (response.status === 401) return { response: null, unauthorized: true };
  }

  return { response, unauthorized: false };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getApiErrorMessage(body: unknown, fallback: string): string {
  if (isPlainObject(body) && typeof body.message === "string" && body.message.trim()) {
    return body.message;
  }
  return fallback;
}
