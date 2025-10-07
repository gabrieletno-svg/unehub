
'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';

interface MeetingDetails {
  roomName: string;
  userName: string;
}

interface MeetingContextType {
  isInMeeting: boolean;
  meetingDetails: MeetingDetails | null;
  joinMeeting: (details: MeetingDetails) => void;
  leaveMeeting: () => void;
}

const MeetingContext = createContext<MeetingContextType | undefined>(undefined);

export function useMeeting() {
  const context = useContext(MeetingContext);
  if (context === undefined) {
    throw new Error('useMeeting must be used within a MeetingProvider');
  }
  return context;
}

export function MeetingProvider({ children }: { children: React.ReactNode }) {
  const [meetingDetails, setMeetingDetails] = useState<MeetingDetails | null>(null);

  const joinMeeting = (details: MeetingDetails) => {
    setMeetingDetails(details);
  };

  const leaveMeeting = () => {
    setMeetingDetails(null);
  };

  const value = useMemo(() => ({
    isInMeeting: !!meetingDetails,
    meetingDetails,
    joinMeeting,
    leaveMeeting,
  }), [meetingDetails]);

  return <MeetingContext.Provider value={value}>{children}</MeetingContext.Provider>;
}
