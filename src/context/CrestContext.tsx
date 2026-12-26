import React, { createContext, useContext } from 'react';

interface MediaContextValue {
  crests: Record<string, string>;
  playerAvatars: Record<string, string>;
}

const CrestContext = createContext<MediaContextValue>({
  crests: {},
  playerAvatars: {},
});

export function CrestProvider({
  crests,
  playerAvatars = {},
  children,
}: {
  crests: Record<string, string>;
  playerAvatars?: Record<string, string>;
  children: React.ReactNode;
}) {
  return (
    <CrestContext.Provider value={{ crests, playerAvatars }}>
      {children}
    </CrestContext.Provider>
  );
}

export function useUploadedCrests(): Record<string, string> {
  return useContext(CrestContext).crests;
}

export function usePlayerAvatars(): Record<string, string> {
  return useContext(CrestContext).playerAvatars;
}

