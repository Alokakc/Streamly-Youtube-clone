import jwt from "jsonwebtoken";

// Firebase ID tokens are RS256 JWTs signed with Google's rotating keys.
// We verify them ourselves so the server never trusts a client-supplied email.
const CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let certCache = { certs: null, expiresAt: 0 };

const getGoogleCerts = async () => {
  if (certCache.certs && Date.now() < certCache.expiresAt) {
    return certCache.certs;
  }
  const res = await fetch(CERTS_URL);
  if (!res.ok) {
    throw new Error("Could not fetch Google signing certificates");
  }
  const certs = await res.json();
  const maxAge = /max-age=(\d+)/.exec(res.headers.get("cache-control") || "");
  certCache = {
    certs,
    expiresAt: Date.now() + (maxAge ? Number(maxAge[1]) * 1000 : 60 * 60 * 1000),
  };
  return certs;
};

/**
 * Verifies a Firebase Auth ID token and returns its payload
 * (contains email, email_verified, name, picture, ...).
 * Throws if the token is missing, forged, expired or for another project.
 */
export const verifyFirebaseIdToken = async (idToken) => {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not configured on the server");
  }
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Google ID token");
  }

  const decoded = jwt.decode(idToken, { complete: true });
  const kid = decoded?.header?.kid;
  const certs = await getGoogleCerts();
  const cert = kid && certs[kid];
  if (!cert) {
    throw new Error("Invalid Google ID token");
  }

  return jwt.verify(idToken, cert, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });
};
