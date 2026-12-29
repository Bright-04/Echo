import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/** Logs one line per request: method, route, status and duration. */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const { method, route } = http.getRequest<Request>();
    const started = Date.now();
    // The route pattern, not the URL: real paths contain emails and invite codes
    const log = (status: number) =>
      this.logger.log(`${method} ${route?.path} ${status} ${Date.now() - started}ms`);

    return next.handle().pipe(
      tap({
        complete: () => log(http.getResponse<Response>().statusCode),
        error: (err) => log(err instanceof HttpException ? err.getStatus() : 500),
      }),
    );
  }
}
