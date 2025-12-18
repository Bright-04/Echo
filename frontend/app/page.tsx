'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import {
  ServerIcon,
  Link2,
  LogIn,
  MessageSquare,
  Shield,
  Zap,
  Users,
  CheckCircle2,
  ArrowRight,
  Code2,
  BookOpen,
  Boxes,
  Github,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export default function Home() {
  const { data: session } = useSession();
  const [currentScreenshot, setCurrentScreenshot] = useState(0);

  const screenshots = [
    {
      title: 'Server Dashboard',
      description: 'Manage your servers and channels in one place',
      color: 'from-blue-500/20 to-purple-500/20',
    },
    {
      title: 'Real-time Chat',
      description: 'Instant messaging with typing indicators',
      color: 'from-green-500/20 to-teal-500/20',
    },
    {
      title: 'Channel Organization',
      description: 'Keep conversations organized by topic',
      color: 'from-orange-500/20 to-red-500/20',
    },
  ];

  const nextScreenshot = () => {
    setCurrentScreenshot((prev) => (prev + 1) % screenshots.length);
  };

  const prevScreenshot = () => {
    setCurrentScreenshot((prev) => (prev - 1 + screenshots.length) % screenshots.length);
  };

  return (
    <main className="min-h-screen bg-background">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-background to-indigo-500/5">
        <div className="max-w-7xl mx-auto px-6 py-24 md:py-32">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left: Headline + CTA */}
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
                <Zap className="h-4 w-4" />
                Real-time collaboration platform
              </div>
              <h1 className="text-5xl md:text-6xl font-black mb-6 leading-tight">
                Team Communication
                <br />
                <span className="text-transparent bg-gradient-to-r from-primary to-indigo-600 bg-clip-text">
                  Reimagined
                </span>
              </h1>
              <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
                Echo brings your team together with servers, channels, and real-time messaging.
                Organize conversations, collaborate effortlessly, and stay connected.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 mb-8">
                {!session?.user ? (
                  <>
                    <Link href="/signup">
                      <Button size="lg" className="w-full sm:w-auto">
                        Get Started Free
                        <ArrowRight className="ml-2 h-5 w-5" />
                      </Button>
                    </Link>
                    <Link href="/signin">
                      <Button size="lg" variant="outline" className="w-full sm:w-auto">
                        <LogIn className="mr-2 h-5 w-5" />
                        Sign In
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/servers">
                      <Button size="lg" className="w-full sm:w-auto">
                        <ServerIcon className="mr-2 h-5 w-5" />
                        Go to Servers
                      </Button>
                    </Link>
                    <Link href="/join">
                      <Button size="lg" variant="outline" className="w-full sm:w-auto">
                        <Link2 className="mr-2 h-5 w-5" />
                        Join Server
                      </Button>
                    </Link>
                  </>
                )}
              </div>

              {/* Trust badges */}
              <div className="flex flex-wrap gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span>Free forever</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span>No credit card</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span>Unlimited channels</span>
                </div>
              </div>
            </div>

            {/* Right: Mockup/Visual */}
            <div className="relative">
              <div className="relative aspect-square rounded-2xl bg-gradient-to-br from-primary/20 to-indigo-500/20 p-8 backdrop-blur-sm border-2 border-primary/10">
                <div className="absolute inset-0 bg-grid-pattern opacity-5"></div>
                <div className="relative h-full flex items-center justify-center">
                  <div className="text-center">
                    <MessageSquare className="h-24 w-24 text-primary mx-auto mb-4" />
                    <p className="text-lg font-semibold text-foreground">Live Preview</p>
                    <p className="text-sm text-muted-foreground">Real-time collaboration</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="py-20 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Powerful Features</h2>
            <p className="text-xl text-muted-foreground">
              Everything you need to keep your team connected
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-xl bg-background border-2 hover:border-primary/50 transition-all hover:shadow-lg">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <ServerIcon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Dedicated Servers</h3>
              <p className="text-sm text-muted-foreground">
                Create servers for teams, projects, or communities
              </p>
            </div>

            <div className="p-6 rounded-xl bg-background border-2 hover:border-primary/50 transition-all hover:shadow-lg">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <MessageSquare className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Real-time Chat</h3>
              <p className="text-sm text-muted-foreground">
                Instant messaging with typing indicators
              </p>
            </div>

            <div className="p-6 rounded-xl bg-background border-2 hover:border-primary/50 transition-all hover:shadow-lg">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Role Permissions</h3>
              <p className="text-sm text-muted-foreground">Granular access control for members</p>
            </div>

            <div className="p-6 rounded-xl bg-background border-2 hover:border-primary/50 transition-all hover:shadow-lg">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Link2 className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Invite Links</h3>
              <p className="text-sm text-muted-foreground">
                Secure invitations with expiry controls
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* WHY ECHO SECTION */}
      <section className="py-20 px-6 bg-background">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold mb-6">Why Choose Echo?</h2>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Zap className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Lightning Fast</h3>
                    <p className="text-muted-foreground text-sm">
                      Built with modern tech stack for instant real-time updates
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Shield className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Secure & Private</h3>
                    <p className="text-muted-foreground text-sm">
                      Role-based access control and JWT authentication
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Team-First Design</h3>
                    <p className="text-muted-foreground text-sm">
                      Intuitive interface designed for seamless collaboration
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Free & Open</h3>
                    <p className="text-muted-foreground text-sm">
                      No hidden costs, unlimited channels and messages
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 rounded-2xl bg-gradient-to-br from-primary/10 to-indigo-500/10 border-2 border-primary/20">
              <h3 className="text-2xl font-bold mb-6 text-center">Echo vs Others</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <span className="text-sm">Real-time messaging</span>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <span className="text-sm">Unlimited channels</span>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <span className="text-sm">Role-based access</span>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <span className="text-sm">Free forever</span>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <span className="text-sm">Open source friendly</span>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SCREENSHOTS / DEMO SECTION */}
      <section className="py-20 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4">See Echo in Action</h2>
            <p className="text-xl text-muted-foreground">Experience the platform that teams love</p>
          </div>

          {/* Screenshot Carousel */}
          <div className="relative">
            <div className="overflow-hidden rounded-2xl border-2 border-primary/20">
              <div
                className={`aspect-video bg-gradient-to-br ${screenshots[currentScreenshot].color} p-12 flex items-center justify-center transition-all`}
              >
                <div className="text-center">
                  <h3 className="text-3xl font-bold mb-3">
                    {screenshots[currentScreenshot].title}
                  </h3>
                  <p className="text-lg text-muted-foreground">
                    {screenshots[currentScreenshot].description}
                  </p>
                </div>
              </div>
            </div>

            {/* Carousel Controls */}
            <div className="flex items-center justify-center gap-4 mt-6">
              <Button variant="outline" size="sm" onClick={prevScreenshot}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex gap-2">
                {screenshots.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentScreenshot(idx)}
                    className={`w-2 h-2 rounded-full transition-all ${
                      idx === currentScreenshot ? 'bg-primary w-8' : 'bg-primary/30'
                    }`}
                  />
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={nextScreenshot}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* DEVELOPER SECTION */}
      <section className="py-20 px-6 bg-background">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4">Built for Developers</h2>
            <p className="text-xl text-muted-foreground">
              Modern tech stack with comprehensive documentation
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-8 rounded-xl bg-slate-50 border-2 hover:border-primary/50 transition-all text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <BookOpen className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Documentation</h3>
              <p className="text-muted-foreground mb-4">Comprehensive guides and API references</p>
              <Link href="/docs">
                <Button variant="outline" size="sm">
                  View Docs
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="p-8 rounded-xl bg-slate-50 border-2 hover:border-primary/50 transition-all text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Code2 className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-3">REST API</h3>
              <p className="text-muted-foreground mb-4">Powerful API for custom integrations</p>
              <Link href="/api/docs">
                <Button variant="outline" size="sm">
                  API Reference
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="p-8 rounded-xl bg-slate-50 border-2 hover:border-primary/50 transition-all text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Boxes className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-3">Tech Stack</h3>
              <p className="text-muted-foreground mb-4">
                Next.js, NestJS, Prisma, PostgreSQL, Socket.IO
              </p>
              <Button variant="outline" size="sm" disabled>
                Learn More
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-12 px-6 bg-slate-900 text-slate-300">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <h3 className="text-xl font-bold text-white mb-4">Echo</h3>
              <p className="text-sm text-slate-400">
                Real-time collaboration platform for modern teams.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-3">Product</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/servers" className="hover:text-white transition-colors">
                    Servers
                  </Link>
                </li>
                <li>
                  <Link href="/channels" className="hover:text-white transition-colors">
                    Channels
                  </Link>
                </li>
                <li>
                  <Link href="/join" className="hover:text-white transition-colors">
                    Join Server
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-3">Developers</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/docs" className="hover:text-white transition-colors">
                    Documentation
                  </Link>
                </li>
                <li>
                  <Link href="/api/docs" className="hover:text-white transition-colors">
                    API Reference
                  </Link>
                </li>
                <li>
                  <a
                    href="https://github.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors flex items-center gap-1"
                  >
                    <Github className="h-4 w-4" />
                    GitHub
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-white mb-3">Company</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/about" className="hover:text-white transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white transition-colors">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors">
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-slate-400">© 2025 Echo. All rights reserved.</p>
            <div className="flex gap-4">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <Github className="h-5 w-5" />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
