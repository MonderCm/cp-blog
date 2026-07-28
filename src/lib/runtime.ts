export function isOfflineDevelopment(): boolean {
  return process.env.NODE_ENV === "development" && process.env.CP_BLOG_OFFLINE === "1";
}
