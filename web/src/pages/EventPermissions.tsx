import { createContext, type ReactNode, useContext } from 'react';

const EventPermissionsContext = createContext(false);

export function useCanManageEvents() {
  return useContext(EventPermissionsContext);
}

export function EventPermissionsProvider({ children }: {
  token: string;
  onUnauthorized: (token: string) => void;
  children: ReactNode;
}) {
  return children;
}
