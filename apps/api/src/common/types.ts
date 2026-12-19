/** The signed-in writer, attached to the request by AuthGuard. */
export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  streakMinimum: number;
  sessionId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}
