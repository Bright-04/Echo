/**
 * Get a valid backend URL with fallback
 * Ensures the URL is valid and complete, preventing build errors
 */
export function getBackendUrl(): string {
  const url = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.BACKEND_URL;

  // Check if URL is valid and complete
  if (url && url !== 'https://' && url !== 'http://' && url.includes('://')) {
    try {
      new URL(url); // Validate URL
      return url;
    } catch {
      // Invalid URL, fall through to default
    }
  }

  // Default fallback for development and builds
  return 'http://localhost:4000';
}

/**
 * Check if backend URL is properly configured (not using fallback)
 */
export function isBackendConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.BACKEND_URL;
  return !!(url && url !== 'https://' && url !== 'http://' && url.includes('localhost') === false);
}
