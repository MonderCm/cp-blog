import { isAbsolute, join } from "path";

function configuredRoot(): string | null {
  const value = process.env.UPLOAD_ROOT?.trim();
  if (!value) return null;
  if (!isAbsolute(value)) throw new Error("UPLOAD_ROOT must be an absolute path");
  return value;
}

export function avatarUploadDirectory(): string {
  const root = configuredRoot();
  if (root) {
    return join(/* turbopackIgnore: true */ root, "avatars");
  }
  return join(/* turbopackIgnore: true */ process.cwd(), "public", "uploads", "avatars");
}

export function assertPersistentUploadStorage(): void {
  if (process.env.NODE_ENV === "production" && !configuredRoot()) {
    throw new Error("UPLOAD_ROOT must be configured for persistent production uploads");
  }
}

export function avatarUploadPublicUrl(filename: string): string {
  const publicBase = process.env.UPLOAD_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (configuredRoot() && !publicBase) {
    throw new Error("UPLOAD_PUBLIC_BASE_URL must be configured with UPLOAD_ROOT");
  }
  const encodedPath = filename.split(/[\\/]+/).map(encodeURIComponent).join("/");
  if (publicBase) {
    return `${publicBase}/avatars/${encodedPath}`;
  }
  return `/uploads/avatars/${encodedPath}`;
}
