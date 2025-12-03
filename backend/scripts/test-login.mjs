#!/usr/bin/env node

/**
 * Test script to verify /auth/login endpoint works correctly
 * Run this after: docker-compose up -d
 * Usage: node test-login.mjs
 */

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';

async function testLogin() {
  console.log('🧪 Testing /auth/login endpoint...\n');

  // Test 1: Login with admin credentials
  console.log('Test 1: Login with admin/admin');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin',
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Login successful!');
      console.log('User data:', JSON.stringify(data, null, 2));
      console.log(`  - ID: ${data.id}`);
      console.log(`  - Username: ${data.username}`);
      console.log(`  - Email: ${data.email}`);
      console.log(`  - Is Admin: ${data.isAdmin}`);
    } else {
      const error = await response.text();
      console.log('❌ Login failed:', error);
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
    console.error('   Make sure backend is running in Docker: docker-compose up -d');
  }

  console.log('\n---\n');

  // Test 2: Login with email
  console.log('Test 2: Login with email (admin@echo.local)');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin@echo.local', // Should work as username OR email
        password: 'admin',
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Email login successful!');
      console.log(`  - Username: ${data.username}`);
    } else {
      const error = await response.text();
      console.log('❌ Email login failed:', error);
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n---\n');

  // Test 3: Login with invalid credentials
  console.log('Test 3: Login with invalid password');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'wrongpassword',
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.status === 401) {
      console.log('✅ Correctly rejected invalid credentials');
    } else {
      console.log('❌ Should have returned 401 Unauthorized');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n---\n');

  // Test 4: Test missing fields
  console.log('Test 4: Login with missing password (validation test)');
  try {
    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin',
      }),
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (response.status === 400) {
      console.log('✅ Correctly validated missing fields');
    } else {
      console.log('⚠️  Expected 400 Bad Request for validation error');
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }

  console.log('\n✨ Test complete!\n');
}

// Run tests
testLogin().catch(console.error);
