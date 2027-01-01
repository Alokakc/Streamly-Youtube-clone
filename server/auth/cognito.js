// Amazon Cognito, spoken to with plain OAuth 2.0 / OpenID Connect.
//
//   1. /api/auth/login sends the browser to Cognito's login page (authorizeRequest)
//   2. Cognito sends it back to /api/auth/callback with a one-time code
//   3. the server swaps that code for tokens, using its client secret
//      (exchangeCode), and checks the ID token's signature against Cognito's
//      public keys (verifyIdToken)
//
// The tokens never reach the browser: it only gets our session cookie.
// PKCE (code_verifier/code_challenge) ties the code to the browser that
// started the login; state stops forged callbacks; nonce stops a stolen
// ID token from being replayed into a new login.
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const random = () => randomBytes(32).toString("base64url");
const trimSlash = (url) => url.replace(/\/+$/, "");

export const cognitoConfig = () => {
  const { COGNITO_DOMAIN, COGNITO_CLIENT_ID, COGNITO_CLIENT_SECRET, COGNITO_USER_POOL_ID, AWS_REGION } = process.env;
  if (!COGNITO_DOMAIN || !COGNITO_CLIENT_ID || !COGNITO_CLIENT_SECRET) {
    throw new Error("Cognito is not configured: set COGNITO_DOMAIN, COGNITO_CLIENT_ID and COGNITO_CLIENT_SECRET");
  }
  const appUrl = trimSlash(process.env.CLIENT_URL || "http://localhost:5173");
  return {
    domain: trimSlash(COGNITO_DOMAIN),
    clientId: COGNITO_CLIENT_ID,
    clientSecret: COGNITO_CLIENT_SECRET,
    // Who signs the ID tokens. Overridable only so the tests can run a fake Cognito.
    issuer: trimSlash(process.env.COGNITO_ISSUER || `https://cognito-idp.${AWS_REGION}.amazonaws.com/${COGNITO_USER_POOL_ID}`),
    appUrl,
    // Built from config, never from the request's Host header.
    redirectUri: `${appUrl}/api/auth/callback`,
  };
};

// Where to send the browser, plus the secrets the callback must check.
export const authorizeRequest = ({ signup = false } = {}) => {
  const { domain, clientId, redirectUri } = cognitoConfig();
  const state = random();
  const nonce = random();
  const verifier = random();
  const url = new URL(`${domain}${signup ? "/signup" : "/oauth2/authorize"}`);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  return { url: url.toString(), state, nonce, verifier };
};

// Public keys Cognito signs with; fetched once, refreshed when a new key id shows up.
let jwks;
const signingKeys = (issuer) => {
  if (!jwks || jwks.issuer !== issuer) {
    jwks = { issuer, get: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)) };
  }
  return jwks.get;
};

export const verifyIdToken = async (idToken, nonce) => {
  const { issuer, clientId } = cognitoConfig();
  const { payload } = await jwtVerify(idToken, signingKeys(issuer), {
    issuer,
    audience: clientId,
    algorithms: ["RS256"],
  });
  if (payload.token_use !== "id") throw new Error("not an ID token");
  if (!nonce || payload.nonce !== nonce) throw new Error("ID token nonce does not match this sign-in");
  return payload;
};

// One-time code -> verified ID token claims (sub, email, email_verified, name, picture).
export const exchangeCode = async (code, verifier, nonce) => {
  const { domain, clientId, clientSecret, redirectUri } = cognitoConfig();
  const res = await fetch(`${domain}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) throw new Error(`token endpoint answered ${res.status}`);
  const { id_token: idToken } = await res.json();
  return verifyIdToken(idToken, nonce);
};

// Cognito's logout also ends its own login session, then returns to the app.
export const logoutUrl = () => {
  const { domain, clientId, appUrl } = cognitoConfig();
  return `${domain}/logout?${new URLSearchParams({ client_id: clientId, logout_uri: `${appUrl}/` })}`;
};
