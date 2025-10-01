
'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';

interface MeetingContextType {
  isInMeeting: boolean;
  setIsInMeeting: (isInMeeting: boolean) => void;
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
  const [isInMeeting, setIsInMeeting] = useState(false);

  const value = useMemo(() => ({
    isInMeeting,
    setIsInMeeting,
  }), [isInMeeting]);

  return <MeetingContext.Provider value={value}>{children}</MeetingContext.Provider>;
}
