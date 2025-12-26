'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Volume2, User } from 'lucide-react';
import { useVoiceChannel } from '@/hooks/useVoiceChannel';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface VoiceChannelViewProps {
  channelId: string;
  channelName: string;
  isVideoChannel?: boolean;
  onLeave?: () => void;
}

export function VoiceChannelView({
  channelId,
  channelName,
  isVideoChannel = false,
  onLeave,
}: VoiceChannelViewProps) {
  const {
    participants,
    isConnected,
    error,
    localStream,
    peerConnections,
    isMuted,
    isVideoEnabled,
    toggleMute,
    toggleVideo,
    leaveVoiceChannel,
  } = useVoiceChannel(channelId, true, isVideoChannel);

  const localVideoRef = useRef<HTMLVideoElement>(null);

  // Set local video stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const handleLeave = () => {
    leaveVoiceChannel();
    onLeave?.();
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Card className="p-6 max-w-md">
          <h2 className="text-lg font-semibold text-destructive mb-2">Connection Error</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={handleLeave} variant="outline" className="mt-4">
            Leave Channel
          </Button>
        </Card>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Connecting to voice channel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      {/* Header */}
      <div className="border-b p-4 bg-background">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-primary" />
          {channelName}
          <span className="text-sm text-muted-foreground font-normal">
            ({participants.length + 1} {participants.length === 0 ? 'participant' : 'participants'})
          </span>
        </h2>
      </div>

      {/* Video Grid */}
      <div className="flex-1 overflow-auto p-4">
        <div
          className={`grid gap-4 ${
            participants.length === 0
              ? 'grid-cols-1'
              : participants.length === 1
                ? 'grid-cols-2'
                : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
          }`}
        >
          {/* Local video/audio */}
          <Card className="relative aspect-video overflow-hidden bg-muted">
            {isVideoChannel && isVideoEnabled ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Avatar className="h-20 w-20">
                  <AvatarFallback>
                    <User className="h-10 w-10" />
                  </AvatarFallback>
                </Avatar>
              </div>
            )}
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
              <span className="text-xs font-medium text-white bg-black/50 px-2 py-1 rounded">
                You
              </span>
              <div className="flex gap-1">
                {isMuted && (
                  <div className="bg-destructive p-1 rounded">
                    <MicOff className="h-3 w-3 text-white" />
                  </div>
                )}
                {isVideoChannel && !isVideoEnabled && (
                  <div className="bg-destructive p-1 rounded">
                    <VideoOff className="h-3 w-3 text-white" />
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Remote participants */}
          {participants.map((participant) => {
            const peerConn = peerConnections.get(participant.userId);
            return (
              <RemoteParticipant
                key={participant.userId}
                participant={participant}
                stream={peerConn?.stream}
                isVideoChannel={isVideoChannel}
              />
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="border-t p-4 bg-background">
        <div className="flex items-center justify-center gap-2">
          <Button
            variant={isMuted ? 'destructive' : 'secondary'}
            size="lg"
            onClick={toggleMute}
            className="gap-2"
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            {isMuted ? 'Unmute' : 'Mute'}
          </Button>

          {isVideoChannel && (
            <Button
              variant={!isVideoEnabled ? 'destructive' : 'secondary'}
              size="lg"
              onClick={toggleVideo}
              className="gap-2"
            >
              {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
              {isVideoEnabled ? 'Stop Video' : 'Start Video'}
            </Button>
          )}

          <Button variant="destructive" size="lg" onClick={handleLeave} className="gap-2">
            <PhoneOff className="h-5 w-5" />
            Leave
          </Button>
        </div>
      </div>
    </div>
  );
}

function RemoteParticipant({
  participant,
  stream,
  isVideoChannel,
}: {
  participant: { userId: string; username: string };
  stream?: MediaStream;
  isVideoChannel: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Detect audio activity
  useEffect(() => {
    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyzer = audioContext.createAnalyser();
    analyzer.fftSize = 256;
    source.connect(analyzer);

    const dataArray = new Uint8Array(analyzer.frequencyBinCount);
    let rafId: number;

    const checkAudioLevel = () => {
      analyzer.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      setIsSpeaking(average > 10);
      rafId = requestAnimationFrame(checkAudioLevel);
    };

    checkAudioLevel();

    return () => {
      cancelAnimationFrame(rafId);
      audioContext.close();
    };
  }, [stream]);

  const hasVideo = stream?.getVideoTracks().some((track) => track.enabled);

  return (
    <Card
      className={`relative aspect-video overflow-hidden bg-muted ${
        isSpeaking ? 'ring-2 ring-primary' : ''
      }`}
    >
      {isVideoChannel && hasVideo ? (
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <Avatar className="h-20 w-20">
            <AvatarFallback>
              <User className="h-10 w-10" />
            </AvatarFallback>
          </Avatar>
        </div>
      )}
      <div className="absolute bottom-2 left-2 right-2">
        <span className="text-xs font-medium text-white bg-black/50 px-2 py-1 rounded inline-block">
          {participant.username}
        </span>
      </div>
      {isSpeaking && (
        <div className="absolute top-2 right-2 bg-primary p-1 rounded">
          <Volume2 className="h-3 w-3 text-white" />
        </div>
      )}
    </Card>
  );
}
