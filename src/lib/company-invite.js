import { randomBytes } from "node:crypto";

export const inviteCodePattern = /^[A-F0-9]{24}$/;

export function newInviteCode() {
  return randomBytes(12).toString("hex").toUpperCase();
}
