'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useSocket } from '@/app/hooks/useSocket';

type PeerConnection = {
  userId: string;
  connection: RTCPeerConnection;
  stream?: MediaStream;
};

export function useVoiceChannel(
  channelId: string | null,
  enabled: boolean,
  initialVideoEnabled = false,
) {
  const { socket } = useSocket();
  const [participants, setParticipants] = useState<Array<{ userId: string; username: string }>>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, PeerConnection>>(new Map());
  const [peerConnections, setPeerConnections] = useState<Map<string, PeerConnection>>(new Map());
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(initialVideoEnabled);
  const hasAutoJoinedRef = useRef(false);

  // ICE servers configuration (public STUN servers)
  const iceServers = useMemo(
    () => [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
    [],
  );

  const createPeerConnection = useCallback(
    (userId: string) => {
      const pc = new RTCPeerConnection({ iceServers });

      // Add local stream tracks to the connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          if (localStreamRef.current) {
            pc.addTrack(track, localStreamRef.current);
          }
        });
      }

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate && channelId) {
          socket?.emit('voice:ice-candidate', {
            channelId,
            targetUserId: userId,
            candidate: event.candidate,
          });
        }
      };

      // Handle incoming stream
      pc.ontrack = (event) => {
        const peerConn = peerConnectionsRef.current.get(userId);
        if (peerConn) {
          peerConn.stream = event.streams[0];
          peerConnectionsRef.current.set(userId, peerConn);
          setPeerConnections(new Map(peerConnectionsRef.current));
        }
      };

      return pc;
    },
    [channelId, socket, iceServers],
  );

  const joinVoiceChannel = useCallback(async () => {
    if (!channelId || !socket) {
      setError('Not connected to server. Please refresh the page.');
      return;
    }

    if (!socket.connected) {
      setError(
        'Socket.IO connection failed. Check if backend is running on ' +
          (process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000'),
      );
      return;
    }

    try {
      // First join the Socket.IO room with timeout
      await Promise.race([
        new Promise<void>((resolve, reject) => {
          socket.emit(
            'join:channel',
            { channelId },
            (response: { ok: boolean; error?: string }) => {
              if (response.ok) {
                resolve();
              } else {
                console.error('[Voice] ✗ Failed to join room:', response.error);
                reject(new Error(response.error || 'Failed to join room'));
              }
            },
          );
        }),
        new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout joining Socket.IO room')), 10000),
        ),
      ]);

      // Get user media
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideoEnabled,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);

      // Join voice channel via socket
      socket.emit(
        'voice:join',
        { channelId },
        (response: {
          ok: boolean;
          users?: Array<{ userId: string; username: string }>;
          error?: string;
        }) => {
          if (response.ok) {
            setIsConnected(true);
            if (response.users) {
              setParticipants(response.users);
              // Create peer connections for existing users
              response.users.forEach((user) => {
                const pc = createPeerConnection(user.userId);
                peerConnectionsRef.current.set(user.userId, {
                  userId: user.userId,
                  connection: pc,
                });
                setPeerConnections(new Map(peerConnectionsRef.current));
                // Create and send offer
                pc.createOffer()
                  .then((offer) => pc.setLocalDescription(offer))
                  .then(() => {
                    socket.emit('voice:offer', {
                      channelId,
                      targetUserId: user.userId,
                      offer: pc.localDescription,
                    });
                  });
              });
            }
          } else {
            console.error('[Voice] ✗ Failed to join voice channel:', response.error);
            setError(response.error || 'Failed to join voice channel');
          }
        },
      );
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to access media devices';
      console.error('[Voice] ✗ Error joining voice channel:', err);
      setError(errorMsg);
    }
  }, [channelId, socket, isVideoEnabled, createPeerConnection]);

  const leaveVoiceChannel = useCallback(() => {
    if (!channelId || !socket) return;

    // Stop local stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }

    // Close all peer connections
    peerConnectionsRef.current.forEach((peerConn) => {
      peerConn.connection.close();
    });
    peerConnectionsRef.current.clear();
    setPeerConnections(new Map());
    // Leave voice channel via socket
    socket.emit('voice:leave', { channelId });
    setIsConnected(false);
    setParticipants([]);
  }, [channelId, socket]);

  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  }, [isMuted]);

  const toggleVideo = useCallback(async () => {
    if (!localStreamRef.current) return;

    const videoTracks = localStreamRef.current.getVideoTracks();

    if (videoTracks.length === 0) {
      // No video tracks exist, request video permission
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });

        // Add video tracks to the local stream
        videoStream.getVideoTracks().forEach((track) => {
          localStreamRef.current?.addTrack(track);
          // Add track to all peer connections
          peerConnectionsRef.current.forEach((peerConn) => {
            const sender = peerConn.connection.getSenders().find((s) => s.track?.kind === 'video');
            if (!sender) {
              peerConn.connection.addTrack(track, localStreamRef.current!);
            }
          });
        });

        setIsVideoEnabled(true);
      } catch (err) {
        console.error('Failed to get video permission:', err);
        setError('Failed to access camera. Please check your permissions.');
      }
    } else {
      // Toggle existing video tracks
      videoTracks.forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsVideoEnabled(!isVideoEnabled);
    }
  }, [isVideoEnabled]);

  // Handle socket events
  useEffect(() => {
    if (!socket || !channelId) return;

    const handleUserJoined = (data: { channelId: string; userId: string; username: string }) => {
      if (data.channelId !== channelId) return;
      setParticipants((prev) => {
        // Check if user already exists to avoid duplicates
        if (prev.some((p) => p.userId === data.userId)) {
          return prev;
        }
        return [...prev, { userId: data.userId, username: data.username }];
      });
    };

    const handleUserLeft = (data: { channelId: string; userId: string }) => {
      if (data.channelId !== channelId) return;
      setParticipants((prev) => prev.filter((p) => p.userId !== data.userId));
      // Close and remove peer connection
      const peerConn = peerConnectionsRef.current.get(data.userId);
      if (peerConn) {
        peerConn.connection.close();
        peerConnectionsRef.current.delete(data.userId);
        setPeerConnections(new Map(peerConnectionsRef.current));
      }
    };

    const handleOffer = async (data: {
      channelId: string;
      fromUserId: string;
      offer: RTCSessionDescriptionInit;
    }) => {
      if (data.channelId !== channelId) return;

      const pc = createPeerConnection(data.fromUserId);
      peerConnectionsRef.current.set(data.fromUserId, {
        userId: data.fromUserId,
        connection: pc,
      });
      setPeerConnections(new Map(peerConnectionsRef.current));

      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('voice:answer', {
        channelId,
        targetUserId: data.fromUserId,
        answer: pc.localDescription,
      });
    };

    const handleAnswer = async (data: {
      channelId: string;
      fromUserId: string;
      answer: RTCSessionDescriptionInit;
    }) => {
      if (data.channelId !== channelId) return;

      const peerConn = peerConnectionsRef.current.get(data.fromUserId);
      if (peerConn) {
        await peerConn.connection.setRemoteDescription(new RTCSessionDescription(data.answer));
      }
    };

    const handleIceCandidate = async (data: {
      channelId: string;
      fromUserId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      if (data.channelId !== channelId) return;

      const peerConn = peerConnectionsRef.current.get(data.fromUserId);
      if (peerConn) {
        await peerConn.connection.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    };

    socket.on('voice:user-joined', handleUserJoined);
    socket.on('voice:user-left', handleUserLeft);
    socket.on('voice:offer', handleOffer);
    socket.on('voice:answer', handleAnswer);
    socket.on('voice:ice-candidate', handleIceCandidate);

    return () => {
      socket.off('voice:user-joined', handleUserJoined);
      socket.off('voice:user-left', handleUserLeft);
      socket.off('voice:offer', handleOffer);
      socket.off('voice:answer', handleAnswer);
      socket.off('voice:ice-candidate', handleIceCandidate);
    };
  }, [socket, channelId, createPeerConnection]);

  // Auto join on mount when enabled
  useEffect(() => {
    const shouldAutoJoin =
      enabled && channelId && socket?.connected && !isConnected && !hasAutoJoinedRef.current;

    if (shouldAutoJoin) {
      hasAutoJoinedRef.current = true;
      // Use setTimeout to avoid calling setState synchronously in effect
      const timer = setTimeout(() => {
        joinVoiceChannel();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [enabled, channelId, socket, isConnected, isVideoEnabled, joinVoiceChannel]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isConnected) {
        leaveVoiceChannel();
      }
    };
  }, [isConnected, leaveVoiceChannel]);

  return {
    participants,
    isConnected,
    error,
    localStream,
    peerConnections,
    isMuted,
    isVideoEnabled,
    toggleMute,
    toggleVideo,
    joinVoiceChannel,
    leaveVoiceChannel,
  };
}
