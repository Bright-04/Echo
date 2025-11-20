export default () => ({
  port: parseInt(process.env.PORT || '4000', 10),
  nextAuthSecret: process.env.NEXTAUTH_SECRET,
  databaseUrl: process.env.DATABASE_URL,
});
