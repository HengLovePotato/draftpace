import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isIsoDate } from '../domain/dates.js';
import type { AuthUser } from './types.js';

export const IS_PUBLIC = 'draftpace:isPublic';

/** Marks a route as reachable without signing in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Injects the signed-in writer (set by AuthGuard). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<Request>().user;
  if (!user) throw new UnauthorizedException('Sign in to continue.');
  return user;
});

/** A real calendar date written as YYYY-MM-DD. */
export function IsIsoDate(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isIsoDate',
      target: object.constructor,
      propertyName,
      options: { message: `${propertyName} must be a date in YYYY-MM-DD format`, ...options },
      validator: { validate: (value: unknown) => isIsoDate(value) },
    });
}
