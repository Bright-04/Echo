/**
 * Check NextAuth session status with detailed debugging
 */

async function checkSession() {
  const FRONTEND = 'http://localhost:3000';

  console.log('🔍 Checking NextAuth Session\n');

  // Test 1: Check if NextAuth endpoint is working
  console.log('1️⃣ Testing NextAuth session endpoint...');
  try {
    const sessionRes = await fetch(`${FRONTEND}/api/auth/session`);
    const sessionData = await sessionRes.json();
    console.log('Session response:', JSON.stringify(sessionData, null, 2));

    if (!sessionData || !sessionData.user) {
      console.error('❌ No active session found');
      console.log('\n💡 This means NextAuth session is not being stored.');
      console.log('Possible causes:');
      console.log('- Cookies are not being set (check browser cookies)');
      console.log('- NEXTAUTH_URL is not configured correctly');
      console.log('- Session strategy is not working');
      return;
    }

    console.log('✅ Active session found:', sessionData.user);
  } catch (err) {
    console.error('❌ Failed to check session:', err.message);
    return;
  }

  // Test 2: Check environment variables
  console.log('\n2️⃣ Checking server-side environment...');
  try {
    const envRes = await fetch(`${FRONTEND}/api/auth/debug-token`);
    const envData = await envRes.json();
    console.log('Token debug response:', JSON.stringify(envData, null, 2));
  } catch (err) {
    console.error('Failed to check environment:', err.message);
  }
}

checkSession().catch(console.error);
