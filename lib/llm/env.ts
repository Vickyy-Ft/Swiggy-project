/**
 * Load .env files into process.env for standalone scripts (capture, import).
 * Node's loadEnvFile keeps existing environment variables and throws when a
 * file is missing, so missing files are ignored. Next.js loads .env itself.
 */
export function loadEnvFiles(paths: string[] = [".env.local", ".env"]): void {
  for (const path of paths) {
    try {
      process.loadEnvFile(path);
    } catch {
      /* file missing: fine */
    }
  }
}
