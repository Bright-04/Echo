import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import * as bcrypt from 'bcrypt';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import jwt from 'jsonwebtoken';

// Type definitions for Socket.IO responses
type VoiceJoinResponse = {
  ok: boolean;
  users?: Array<{ userId: string; username: string }>;
  error?: string;
};

type VoiceUserJoinedEvent = {
  channelId: string;
  userId: string;
  username: string;
};

type VoiceUserLeftEvent = {
  channelId: string;
  userId: string;
};

type VoiceOfferEvent = {
  channelId: string;
  fromUserId: string;
  offer: { type: string; sdp: string };
};

type VoiceAnswerEvent = {
  channelId: string;
  fromUserId: string;
  answer: { type: string; sdp: string };
};

type VoiceIceCandidateEvent = {
  channelId: string;
  fromUserId: string;
  candidate: { candidate: string; sdpMid: string; sdpMLineIndex: number };
};

type VoiceStateResponse = {
  channelId: string;
  participants: Array<{ userId: string; username: string; avatarUrl?: string }>;
};

type StandardResponse = {
  ok: boolean;
  error?: string;
};

describe('Voice/Video WebRTC E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Test users and sockets
  let user1Token: string;
  let user2Token: string;
  let user1Id: string;
  let user2Id: string;
  let socket1: ClientSocket;
  let socket2: ClientSocket;

  // Test server and channel
  let serverId: string;
  let channelId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
    await app.listen(4001); // Use different port for testing

    prisma = app.get<PrismaService>(PrismaService);

    // Create test users
    const hashedPassword = await bcrypt.hash('testpass', 10);
    const user1 = await prisma.user.create({
      data: {
        email: 'voiceuser1@test.com',
        username: 'voiceuser1',
        password: hashedPassword,
      },
    });
    const user2 = await prisma.user.create({
      data: {
        email: 'voiceuser2@test.com',
        username: 'voiceuser2',
        password: hashedPassword,
      },
    });

    user1Id = user1.id;
    user2Id = user2.id;

    // Generate tokens using jwt.sign directly (since AuthService doesn't have generateToken)
    const secret = process.env.NEXTAUTH_SECRET || 'test-secret';
    user1Token = jwt.sign(
      {
        sub: user1.id,
        email: user1.email,
        username: user1.username,
      },
      secret,
      { expiresIn: '1h' },
    );
    user2Token = jwt.sign(
      {
        sub: user2.id,
        email: user2.email,
        username: user2.username,
      },
      secret,
      { expiresIn: '1h' },
    );

    // Create test server
    const server = await prisma.server.create({
      data: {
        name: 'Voice Test Server',
        ownerId: user1Id,
        members: {
          create: [
            { userId: user1Id, role: 'OWNER' },
            { userId: user2Id, role: 'MEMBER' },
          ],
        },
      },
    });
    serverId = server.id;

    // Create voice-enabled channel
    const channel = await prisma.channel.create({
      data: {
        serverId,
        name: 'voice-channel',
        type: 'text',
        voiceEnabled: true,
        videoEnabled: true,
        isPublic: true,
      },
    });
    channelId = channel.id;
  });

  afterAll(async () => {
    // Clean up sockets
    if (socket1?.connected) socket1.disconnect();
    if (socket2?.connected) socket2.disconnect();

    // Clean up database
    await prisma.channelMember.deleteMany({});
    await prisma.channel.deleteMany({});
    await prisma.serverMember.deleteMany({});
    await prisma.server.deleteMany({});
    await prisma.user.deleteMany({
      where: { email: { in: ['voiceuser1@test.com', 'voiceuser2@test.com'] } },
    });

    await app.close();
  });

  beforeEach(() => {
    // Create fresh socket connections for each test
    socket1 = ioClient('http://localhost:4001', {
      auth: { token: user1Token },
      transports: ['websocket'],
    });

    socket2 = ioClient('http://localhost:4001', {
      auth: { token: user2Token },
      transports: ['websocket'],
    });
  });

  afterEach(() => {
    // Disconnect sockets after each test
    if (socket1?.connected) socket1.disconnect();
    if (socket2?.connected) socket2.disconnect();
  });

  describe('Voice Channel Join/Leave', () => {
    it('should allow user to join voice channel', (done) => {
      socket1.on('connect', () => {
        socket1.emit('voice:join', { channelId }, (response: VoiceJoinResponse) => {
          expect(response.ok).toBe(true);
          expect(response.users).toBeDefined();
          expect(Array.isArray(response.users)).toBe(true);
          done();
        });
      });
    });

    it('should reject join for non-voice channel', (done) => {
      // Create text-only channel
      prisma.channel
        .create({
          data: {
            serverId,
            name: 'text-only',
            type: 'text',
            voiceEnabled: false,
            videoEnabled: false,
            isPublic: true,
          },
        })
        .then((textChannel) => {
          socket1.on('connect', () => {
            socket1.emit(
              'voice:join',
              { channelId: textChannel.id },
              (response: VoiceJoinResponse) => {
                expect(response.ok).toBe(false);
                expect(response.error).toContain('Voice/video not enabled');
                done();
              },
            );
          });
        });
    });

    it('should notify other users when someone joins', (done) => {
      let user1Joined = false;
      let user2Notified = false;

      socket2.on('connect', () => {
        // User 2 joins first
        socket2.emit('voice:join', { channelId }, (response: VoiceJoinResponse) => {
          expect(response.ok).toBe(true);

          // Listen for user 1 joining
          socket2.on('voice:user-joined', (data: VoiceUserJoinedEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.userId).toBe(user1Id);
            expect(data.username).toBeDefined();
            user2Notified = true;

            if (user1Joined && user2Notified) done();
          });

          // Now user 1 joins
          socket1.on('connect', () => {
            socket1.emit('voice:join', { channelId }, (response: VoiceJoinResponse) => {
              expect(response.ok).toBe(true);
              expect(response.users).toHaveLength(1); // Should see user2
              expect(response.users![0].userId).toBe(user2Id);
              user1Joined = true;

              if (user1Joined && user2Notified) done();
            });
          });
        });
      });
    });

    it('should notify others when user leaves', (done) => {
      socket2.on('connect', () => {
        // User 2 joins
        socket2.emit('voice:join', { channelId }, () => {
          // Listen for user 1 leaving
          socket2.on('voice:user-left', (data: VoiceUserLeftEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.userId).toBe(user1Id);
            done();
          });

          // User 1 joins then leaves
          socket1.on('connect', () => {
            socket1.emit('voice:join', { channelId }, () => {
              socket1.emit('voice:leave', { channelId });
            });
          });
        });
      });
    });
  });

  describe('WebRTC Signaling', () => {
    it('should forward offer from user1 to user2', (done) => {
      const mockOffer = {
        type: 'offer',
        sdp: 'mock-sdp-offer-data',
      };

      socket2.on('connect', () => {
        // User 2 joins and listens for offer
        socket2.emit('voice:join', { channelId }, () => {
          socket2.on('voice:offer', (data: VoiceOfferEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.fromUserId).toBe(user1Id);
            expect(data.offer).toEqual(mockOffer);
            done();
          });
        });
      });

      socket1.on('connect', () => {
        // User 1 joins and sends offer
        socket1.emit('voice:join', { channelId }, () => {
          socket1.emit(
            'voice:offer',
            {
              channelId,
              targetUserId: user2Id,
              offer: mockOffer,
            },
            (response: StandardResponse) => {
              expect(response.ok).toBe(true);
            },
          );
        });
      });
    });

    it('should forward answer from user2 to user1', (done) => {
      const mockAnswer = {
        type: 'answer',
        sdp: 'mock-sdp-answer-data',
      };

      socket1.on('connect', () => {
        // User 1 joins and listens for answer
        socket1.emit('voice:join', { channelId }, () => {
          socket1.on('voice:answer', (data: VoiceAnswerEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.fromUserId).toBe(user2Id);
            expect(data.answer).toEqual(mockAnswer);
            done();
          });
        });
      });

      socket2.on('connect', () => {
        // User 2 joins and sends answer
        socket2.emit('voice:join', { channelId }, () => {
          socket2.emit(
            'voice:answer',
            {
              channelId,
              targetUserId: user1Id,
              answer: mockAnswer,
            },
            (response: StandardResponse) => {
              expect(response.ok).toBe(true);
            },
          );
        });
      });
    });

    it('should forward ICE candidates between users', (done) => {
      const mockCandidate = {
        candidate: 'mock-ice-candidate',
        sdpMid: 'audio',
        sdpMLineIndex: 0,
      };

      socket1.on('connect', () => {
        // User 1 joins and listens for ICE candidate
        socket1.emit('voice:join', { channelId }, () => {
          socket1.on('voice:ice-candidate', (data: VoiceIceCandidateEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.fromUserId).toBe(user2Id);
            expect(data.candidate).toEqual(mockCandidate);
            done();
          });
        });
      });

      socket2.on('connect', () => {
        // User 2 joins and sends ICE candidate
        socket2.emit('voice:join', { channelId }, () => {
          socket2.emit(
            'voice:ice-candidate',
            {
              channelId,
              targetUserId: user1Id,
              candidate: mockCandidate,
            },
            (response: StandardResponse) => {
              expect(response.ok).toBe(true);
            },
          );
        });
      });
    });
  });

  describe('Voice State API', () => {
    it('should return empty participants for channel with no voice users', async () => {
      const response = await fetch(`http://localhost:4001/channels/${channelId}/voice-state`, {
        headers: {
          Authorization: `Bearer ${user1Token}`,
        },
      });

      expect(response.ok).toBe(true);
      const data = await response.json();
      expect(data.channelId).toBe(channelId);
      expect(data.participants).toEqual([]);
    });

    it('should return participants after users join voice channel', (done) => {
      socket1.on('connect', () => {
        socket1.emit('voice:join', { channelId }, async () => {
          socket2.on('connect', () => {
            socket2.emit('voice:join', { channelId }, async () => {
              // Give it a moment to register
              await new Promise((resolve) => setTimeout(resolve, 100));

              const response = await fetch(
                `http://localhost:4001/channels/${channelId}/voice-state`,
                {
                  headers: {
                    Authorization: `Bearer ${user1Token}`,
                  },
                },
              );

              expect(response.ok).toBe(true);
              const data = (await response.json()) as VoiceStateResponse;
              expect(data.channelId).toBe(channelId);
              expect(data.participants).toHaveLength(2);

              const userIds = data.participants.map((p) => p.userId);
              expect(userIds).toContain(user1Id);
              expect(userIds).toContain(user2Id);

              done();
            });
          });
        });
      });
    });
  });

  describe('Disconnect Cleanup', () => {
    it('should remove user from voice channel on disconnect', (done) => {
      socket2.on('connect', () => {
        // User 2 joins and listens for user 1 leaving
        socket2.emit('voice:join', { channelId }, () => {
          socket2.on('voice:user-left', (data: VoiceUserLeftEvent) => {
            expect(data.channelId).toBe(channelId);
            expect(data.userId).toBe(user1Id);
            done();
          });

          // User 1 joins then disconnects
          socket1.on('connect', () => {
            socket1.emit('voice:join', { channelId }, () => {
              // Disconnect without explicit leave
              socket1.disconnect();
            });
          });
        });
      });
    });
  });
});
