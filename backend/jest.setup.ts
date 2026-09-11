// Deterministic, non-secret test environment. CI and local runs may override
// DATABASE_URL; nothing here is a real credential.
process.env.NODE_ENV = 'test';
process.env.NEXTAUTH_SECRET ??= 'test-secret-not-for-production';
process.env.DATABASE_URL ??= 'postgresql://echo:echo@localhost:5432/echo_test?schema=public';
