// AI-assisted: see AI-ATTRIBUTION.md

import type { UserDao } from "../dao/UserDao";
import { ClientError } from "./ClientError";

export function requireText(value: string, label: string): void {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ClientError(`Missing ${label}`);
  }
}

export function normalizeAlias(alias: string, label = "user alias"): string {
  requireText(alias, label);
  const trimmed = alias.trim();
  const normalized = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
  if (!/^@[A-Za-z0-9]+$/.test(normalized)) {
    throw new ClientError("Alias must contain only letters and numbers");
  }
  return normalized;
}

export async function requireExistingUser(userDao: UserDao, alias: string) {
  const user = await userDao.getUser(alias);
  if (!user) {
    throw new ClientError("User does not exist");
  }
  return user;
}

export function requirePageSize(pageSize: number): void {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new ClientError("Page size must be a positive integer");
  }
}
