import React from 'react';
import SampleComponent from './SampleComponent';

export default function Home() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <h1 className="text-4xl font-bold mb-4 text-foreground">
        Welcome to Echo
      </h1>
      <p className="mb-8 text-muted-foreground text-lg">
        Next.js 15 + Tailwind CSS + shadcn/ui
      </p>
      <SampleComponent />
    </main>
  );
}
