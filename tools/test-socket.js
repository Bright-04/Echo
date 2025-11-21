#!/usr/bin/env node
/*
  Test script for Socket.IO realtime gateway.

  Usage:
    node tools/test-socket.js <TOKEN> <CHANNEL_ID>

  Notes:
  - The script expects a compact JWT token (JWS) as the first argument.
    You can obtain this token in the browser after signing in by running:
      fetch('/api/auth/token').then(r => r.text()).then(console.log)
  - Install dependency before running:
      npm install socket.io-client
*/

/* eslint-disable @typescript-eslint/no-var-requires */
const { io } = require('socket.io-client');

const [, , token, channelId] = process.argv;

if (!token || !channelId) {
  console.error('Usage: node tools/test-socket.js <TOKEN> <CHANNEL_ID>');
  process.exit(2);
}

const BACKEND = process.env.BACKEND_URL || 'http://localhost:4000';

console.log(`Connecting to ${BACKEND} with channel ${channelId}...`);

const socket = io(BACKEND, {
  auth: { token },
  transports: ['websocket'],
  reconnectionAttempts: 2,
});

socket.on('connect', () => {
  console.log('[socket] connected', socket.id);

  socket.emit('join:channel', { channelId }, (res) => {
    console.log('[socket] join:channel ->', res);
  });

  // send a test message after joining
  setTimeout(() => {
    socket.emit(
      'message:send',
      { channelId, content: `Hello from test client at ${new Date().toISOString()}` },
      (r) => {
        console.log('[socket] message:send ->', r);
      },
    );
  }, 800);
});

socket.on('connect_error', (err) => {
  console.error('[socket] connect_error', err && err.message ? err.message : err);
});

socket.on('disconnect', (reason) => {
  console.log('[socket] disconnected', reason);
});

socket.on('message:new', (m) => {
  console.log('[socket] message:new', m);
});

// keep the process alive for a short time to receive events
setTimeout(() => {
  console.log('[socket] exiting');
  socket.close();
  process.exit(0);
}, 8000);
