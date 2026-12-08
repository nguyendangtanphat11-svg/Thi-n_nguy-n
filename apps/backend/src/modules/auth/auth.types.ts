export interface SessionIdentity {
  userId: string;
  sessionId: string;
}

export interface AccessTokenClaims {
  sub: string;
  sid: string;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

export interface OpaqueToken {
  /** Return only to the intended recipient; never log or store this value. */
  token: string;
  /** Store only this value in MySQL. */
  tokenHash: string;
}
