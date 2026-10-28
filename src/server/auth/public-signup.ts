export function isPublicSignupEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production" || env.PUBLIC_SIGNUP_ENABLED === "true";
}
