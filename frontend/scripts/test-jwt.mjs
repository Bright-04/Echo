/**
 * Test script to verify JWT token with backend
 * Run: node scripts/test-jwt.mjs
 */

async function testJwt() {
  const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';

  console.log('🔍 Testing JWT token...\n');

  // Step 1: Get token from frontend
  console.log('1️⃣ Fetching token from frontend...');
  const tokenRes = await fetch(`${FRONTEND_URL}/api/auth/token`, {
    headers: {
      Cookie: process.argv[2] || '', // Pass cookies from command line if needed
    },
  });

  if (!tokenRes.ok) {
    console.error('❌ Failed to get token from frontend:', tokenRes.status, tokenRes.statusText);
    const body = await tokenRes.text();
    console.error('Response:', body);
    process.exit(1);
  }

  const tokenData = await tokenRes.json();
  console.log('✅ Token response:', tokenData);

  if (!tokenData.token) {
    console.error('❌ No token in response. User may not be signed in.');
    console.log('\n💡 To fix: Sign in at', `${FRONTEND_URL}/api/auth/signin`);
    process.exit(1);
  }

  const token = tokenData.token;
  console.log('\n2️⃣ Token preview:', token.substring(0, 50) + '...');

  // Step 2: Decode token (without verification)
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    console.log('\n3️⃣ Decoded payload:', JSON.stringify(payload, null, 2));
  } catch (err) {
    console.error('❌ Failed to decode token:', err.message);
  }

  // Step 3: Test with backend
  console.log('\n4️⃣ Testing token with backend...');
  const backendRes = await fetch(`${BACKEND_URL}/servers`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  console.log('Response status:', backendRes.status, backendRes.statusText);

  if (backendRes.ok) {
    console.log('✅ Backend accepted token!');
    const data = await backendRes.json();
    console.log('Response data:', data);
  } else {
    console.error('❌ Backend rejected token');
    const body = await backendRes.text();
    console.error('Response body:', body);

    console.log('\n🔍 Troubleshooting:');
    console.log('- Check NEXTAUTH_SECRET is the same in both frontend/.env.local and backend/.env');
    console.log('- Check backend logs for JWT verification errors');
    console.log('- Verify backend is running and accessible at', BACKEND_URL);
  }
}

testJwt().catch(console.error);
