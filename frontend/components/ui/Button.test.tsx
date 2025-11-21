import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Button } from './Button';

describe('Button component', () => {
  it('renders with children and default variant', () => {
    render(<Button>Click me</Button>);
    const btn = screen.getByRole('button', { name: /click me/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveClass('inline-flex');
  });

  it('accepts variant and size props', () => {
    render(
      <Button variant="ghost" size="sm">
        Small Ghost
      </Button>,
    );
    const btn = screen.getByRole('button', { name: /small ghost/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveClass('h-9');
  });
});
