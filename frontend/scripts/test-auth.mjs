/**
 * Quick diagnostic to test JWT authentication flow
 */

console.log('🔍 Testing JWT Authentication Flow\n');

async function testAuth() {
  const BACKEND = 'http://localhost:4000';
  const FRONTEND = 'http://localhost:3000';

  // Test 1: Check backend health
  console.log('1️⃣ Testing backend health...');
  try {
    const health = await fetch(`${BACKEND}/health`);
    const data = await health.json();
    console.log('✅ Backend is healthy:', data);
  } catch (err) {
    console.error('❌ Backend is not responding:', err.message);
    return;
  }

  // Test 2: Get JWT token from frontend
  console.log('\n2️⃣ Getting JWT token from frontend...');
  try {
    const tokenRes = await fetch(`${FRONTEND}/api/auth/token`);
    const tokenData = await tokenRes.json();

    if (!tokenData.ok || !tokenData.token) {
      console.error('❌ No token available. You need to sign in first.');
      console.log('Response:', tokenData);
      console.log('\n💡 Please sign in at:', `${FRONTEND}/api/auth/signin`);
      return;
    }

    console.log('✅ Token received');
    const token = tokenData.token;

    // Decode token to see payload
    const parts = token.split('.');
    if (parts.length === 3) {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      console.log('📝 Token payload:', JSON.stringify(payload, null, 2));

      // Check expiry
      const now = Math.floor(Date.now() / 1000);
      const expiresIn = payload.exp - now;
      console.log(`⏰ Expires in: ${Math.floor(expiresIn / 3600)} hours`);
    }

    // Test 3: Try to access protected endpoint
    console.log('\n3️⃣ Testing protected endpoint...');
    const serverRes = await fetch(`${BACKEND}/servers`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    console.log(`Response status: ${serverRes.status} ${serverRes.statusText}`);

    if (serverRes.ok) {
      const servers = await serverRes.json();
      console.log('✅ Authentication successful!');
      console.log(`Found ${servers.length} servers`);
    } else {
      console.error('❌ Backend rejected the token');
      const errorBody = await serverRes.text();
      console.error('Error:', errorBody);

      console.log('\n🔍 Troubleshooting:');
      console.log('- Check if NEXTAUTH_SECRET matches in frontend and backend');
      console.log('- Check backend logs for JWT validation errors');
      console.log('- Try signing out and signing back in');
    }
  } catch (err) {
    console.error('❌ Test failed:', err.message);
  }
}

testAuth().catch(console.error);
