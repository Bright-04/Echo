// Simple sanity check script that requests /health.
// Usage: `node scripts/sanity-check.js` (run from backend/)
const url = process.env.URL || 'http://localhost:4000/health';

async function run() {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.error('Sanity check failed:', res.status, res.statusText);
      process.exit(2);
    }
    const body = await res.json();
    console.log('Sanity OK:', body);
    process.exit(0);
  } catch (err) {
    console.error('Sanity check error:', err);
    process.exit(2);
  }
}

run();
