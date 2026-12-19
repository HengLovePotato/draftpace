import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiResponse } from '@nestjs/swagger';

/** Shape of every error response (NestJS default). */
export class ErrorDto {
  @ApiProperty({ example: 400 })
  statusCode: number;
  @ApiProperty({ example: 'Bad Request' })
  error: string;
  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['targetWords must not be less than 1'],
  })
  message: string | string[];
}

const DESCRIPTIONS: Record<number, string> = {
  400: 'Validation failed',
  401: 'Not signed in, or the session expired',
  404: 'Not found (or owned by another writer)',
  409: 'Conflicts with the current state',
  429: 'Too many attempts; try again in a minute',
};

/** Documents the error responses a route can return. */
export function ApiErrors(...codes: number[]) {
  return applyDecorators(
    ...codes.map((status) =>
      ApiResponse({ status, description: DESCRIPTIONS[status], type: ErrorDto }),
    ),
  );
}
