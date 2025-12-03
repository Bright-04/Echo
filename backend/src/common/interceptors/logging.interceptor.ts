import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * Interceptor to log incoming HTTP requests and JWT tokens
 * Helps debug authentication issues
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url, headers } = request;

    const authHeader = headers.authorization || headers.Authorization || 'NONE';
    const tokenPreview = authHeader.startsWith('Bearer ')
      ? authHeader.substring(0, 50) + '...'
      : authHeader;

    this.logger.log(`${method} ${url} | Auth: ${tokenPreview}`);

    return next.handle().pipe(
      tap({
        error: (err) => {
          this.logger.error(`${method} ${url} | Error: ${err.message}`);
        },
      }),
    );
  }
}
