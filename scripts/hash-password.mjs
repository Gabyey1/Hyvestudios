import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";

const readline = createInterface({ input: process.stdin, output: process.stdout });
const password = await readline.question("Admin password (minimum 14 characters): ");
readline.close();
if (password.length < 14) {
  console.error("Use a password with at least 14 characters.");
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
console.log(`${salt}:${hash}`);
