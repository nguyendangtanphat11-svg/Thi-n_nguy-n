import {
  createContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type {
  MeResponseDto,
  WebLoginRequestDto,
  MfaLoginVerificationRequestDto,
} from "@community-connect/api-contracts";

import type {
  AuthState,
} from "../routes/auth-state";

import {
  sessionManager,
} from "../features/auth/session-manager";

// ==================================================
// AUTHENTICATION CONTEXT VALUE
// ==================================================

export interface AuthContextValue {
  readonly auth: AuthState;

  readonly principal: MeResponseDto | null;

  readonly isAuthenticated: boolean;

  readonly isLoading: boolean;

  login(
    input: WebLoginRequestDto,
  ): Promise<void>;

  completeAdminMfaLogin(input: MfaLoginVerificationRequestDto): Promise<void>;

  logout(): Promise<void>;

  restoreSession(): Promise<void>;

  getAccessToken(): Promise<string>;
}

// ==================================================
// AUTHENTICATION CONTEXT
// ==================================================

export const AuthContext =
  createContext<AuthContextValue | undefined>(
    undefined,
  );

// ==================================================
// AUTH PROVIDER PROPS
// ==================================================

export interface AuthProviderProps {
  children: ReactNode;
}

// ==================================================
// AUTHENTICATION PROVIDER
// ==================================================

export function AuthProvider({
  children,
}: AuthProviderProps) {
  // React subscribes directly to the centralized
  // session manager.

  const snapshot = useSyncExternalStore(
    sessionManager.subscribe,

    sessionManager.getSnapshot,
  );

  // ================================================
  // SESSION BOOTSTRAP
  // ================================================

  useEffect(() => {
    void sessionManager.bootstrap().catch(() => {
      // Session manager already publishes
      // the appropriate failure state.
    });
  }, []);

  // ================================================
  // AUTHENTICATION CONTEXT VALUE
  // ================================================

  const value =
    useMemo<AuthContextValue>(
      () => ({
        auth: snapshot.auth,

        principal: snapshot.principal,

        isAuthenticated:
          snapshot.auth.status ===
          "authenticated",

        isLoading:
          snapshot.auth.status ===
          "loading",

        login: sessionManager.login,
        completeAdminMfaLogin: sessionManager.completeAdminMfaLogin,

        logout: sessionManager.logout,

        restoreSession:
          sessionManager.restoreSession,

        getAccessToken:
          sessionManager.getAccessToken,
      }),

      [snapshot],
    );

  // ================================================
  // RENDER PROVIDER
  // ================================================

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
