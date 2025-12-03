#!/usr/bin/env node

/**
 * Test script to verify /auth/register endpoint works correctly
 * Usage: node test-register.mjs
 */

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';

async function testRegister() {
  console.log('🧪 Testing /auth/register endpoint...\n');

  // Generate unique username/email for testing
  const timestamp = Date.now();
  const testUser = {
    username: `testuser_${timestamp}`,
    email: `test_${timestamp}@echo.local`,
    password: 'test123456',
    name: 'Test User',
  };

  // Test 1: Register new user
  console.log('Test 1: Register new user');
  console.log('User data:', {
    username: testUser.username,
    email: testUser.email,
    name: testUser.name,
  });

  try {
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testUser),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Registration successful!');
      console.log('User data:', JSON.stringify(data, null, 2));
      console.log(`  - ID: ${data.id}`);
      console.log(`  - Username: ${data.username}`);
      console.log(`  - Email: ${data.email}`);
      console.log(`  - Is Admin: ${data.isAdmin}`);
    } else {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      console.log('❌ Registration failed:', error.message || JSON.stringify(error));
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    console.error('   Make sure backend is running: docker-compose up -d');
    return;
  }

  console.log('\n---\n');

  // Test 2: Try to register with same username (should fail)
  console.log('Test 2: Register with duplicate username');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...testUser,
        email: `different_${timestamp}@echo.local`, // Different email
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.status === 409) {
      console.log('✅ Correctly rejected duplicate username (409 Conflict)');
    } else if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.log('⚠️  Registration failed (expected):', error.message || response.statusText);
    } else {
      console.log('❌ Should have rejected duplicate username');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n---\n');

  // Test 3: Try to register with same email (should fail)
  console.log('Test 3: Register with duplicate email');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...testUser,
        username: `different_${timestamp}`, // Different username
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.status === 409) {
      console.log('✅ Correctly rejected duplicate email (409 Conflict)');
    } else if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.log('⚠️  Registration failed (expected):', error.message || response.statusText);
    } else {
      console.log('❌ Should have rejected duplicate email');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n---\n');

  // Test 4: Login with newly registered user
  console.log('Test 4: Login with newly registered user');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: testUser.username,
        password: testUser.password,
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Login successful with new account!');
      console.log(`  - Username: ${data.username}`);
    } else {
      console.log('❌ Login failed for newly registered user');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n---\n');

  // Test 5: Validation - missing required fields
  console.log('Test 5: Register with missing required fields');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'testuser',
        // Missing email and password
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.status === 400) {
      console.log('✅ Correctly validated missing fields (400 Bad Request)');
    } else {
      console.log('⚠️  Expected 400 Bad Request for validation error');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n✨ Test complete!\n');
}

// Run tests
testRegister().catch(console.error);
