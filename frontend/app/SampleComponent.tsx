import React from 'react';
import { Button } from '@/components/ui/Button';

export default function SampleComponent() {
  return (
    <div className="flex flex-col items-center justify-center gap-6 p-8 border rounded-lg bg-card shadow-lg max-w-2xl">
      <h2 className="text-2xl font-bold text-foreground">shadcn/ui + Tailwind CSS Integration</h2>
      <p className="text-muted-foreground text-center">
        This is a demo component showcasing{' '}
        <code className="bg-muted px-2 py-1 rounded">shadcn/ui</code> components styled with
        Tailwind CSS.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <Button variant="default">Default</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="link">Link</Button>
      </div>
      <div className="flex gap-3">
        <Button size="sm">Small</Button>
        <Button size="default">Default</Button>
        <Button size="lg">Large</Button>
      </div>
    </div>
  );
}
