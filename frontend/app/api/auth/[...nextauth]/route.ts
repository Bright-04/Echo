import NextAuth from 'next-auth';
import { getAuthOptions } from '../../../../lib/auth';

// NextAuth handler for the App Router (route handler)
// Exports GET and POST so Next.js will route OAuth callbacks correctly.
const handler = NextAuth(getAuthOptions());

export { handler as GET, handler as POST };
