import { randomUUID } from "node:crypto";

export const newId = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
export const nowStamp = () => new Date().toISOString();

export class NotFoundError extends Error {}
export class ValidationError extends Error {}
