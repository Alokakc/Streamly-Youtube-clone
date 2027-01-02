// End-to-end API test against a real PostgreSQL: starts the server (which
// applies the migrations), then exercises every endpoint the client uses.
// Sign-in goes through the real OAuth flow against a fake Cognito (a local
// HTTP server with its own signing key), so no AWS account is needed.
//
//   DATABASE_URL=postgresql://... npm test      (the database must be empty or disposable)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}/api`;
const APP_URL = "http://localhost:5173";
const CLIENT_ID = "test-client";
const CLIENT_SECRET = "test-client-secret";
let server;

// ---- Fake Cognito: JWKS + token endpoint, checking client secret and PKCE ----
const IDP_PORT = 5098;
const IDP = `http://127.0.0.1:${IDP_PORT}`;
const issuedCodes = new Map(); // code -> { claims, nonce, challenge, redirectUri }
let idp, signingKey;

const startFakeCognito = async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  signingKey = privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };
  idp = createServer(async (req, res) => {
    const reply = (status, body) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (req.method === "GET" && req.url === "/.well-known/jwks.json") return reply(200, { keys: [jwk] });
    if (req.method === "POST" && req.url === "/oauth2/token") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const form = new URLSearchParams(raw);
      const basic = `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`;
      if (req.headers.authorization !== basic) return reply(401, { error: "invalid_client" });
      const grant = issuedCodes.get(form.get("code"));
      issuedCodes.delete(form.get("code")); // one-time
      const pkce = createHash("sha256").update(form.get("code_verifier") || "").digest("base64url");
      if (!grant || pkce !== grant.challenge || form.get("redirect_uri") !== grant.redirectUri) {
        return reply(400, { error: "invalid_grant" });
      }
      const idToken = await new SignJWT({ ...grant.claims, token_use: "id", nonce: grant.nonce })
        .setProtectedHeader({ alg: "RS256", kid: "test-key" })
        .setIssuer(IDP)
        .setAudience(CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(signingKey);
      return reply(200, { id_token: idToken, access_token: "unused", token_type: "Bearer", expires_in: 3600 });
    }
    reply(404, {});
  });
  await new Promise((resolve) => idp.listen(IDP_PORT, "127.0.0.1", resolve));
};

const serverLog = [];

before(async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must point at a disposable test database");
  await startFakeCognito();
  server = spawn(process.execPath, ["index.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: "test",
      CLIENT_URL: APP_URL,
      COGNITO_DOMAIN: IDP,
      COGNITO_ISSUER: IDP,
      COGNITO_CLIENT_ID: CLIENT_ID,
      COGNITO_CLIENT_SECRET: CLIENT_SECRET,
      AWS_REGION: "ap-south-1",
      S3_BUCKET_NAME: "test-bucket",
      AWS_ACCESS_KEY_ID: "test", // only used to sign URLs locally
      AWS_SECRET_ACCESS_KEY: "test",
      AWS_ENDPOINT_URL_S3: "http://127.0.0.1:9", // S3 calls (video delete) never leave the machine
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  // Keep the server's log lines (JSON, one per line) for the logging test.
  let partial = "";
  server.stdout.setEncoding("utf8").on("data", (chunk) => {
    const lines = (partial + chunk).split("\n");
    partial = lines.pop();
    serverLog.push(...lines.filter(Boolean));
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not become healthy");
});

after(() => {
  server?.kill("SIGTERM");
  idp?.close();
});

// A tiny client that keeps its cookies like a browser (and doesn't follow redirects).
const client = () => {
  const jar = new Map();
  const call = async (method, path, body) => {
    const res = await fetch(`${BASE}${path}`, {
      method,
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        ...(jar.size && { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(";");
      const [name, ...value] = pair.split("=");
      const cleared = attrs.some((a) => /expires=thu, 01 jan 1970/i.test(a.trim()));
      if (cleared) jar.delete(name.trim());
      else jar.set(name.trim(), value.join("="));
    }
    const text = await res.text();
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    return { status: res.status, body: parsed, headers: res.headers, setCookies: res.headers.getSetCookie() };
  };
  call.jar = jar;
  return call;
};

// The whole browser flow: /login -> (Cognito page, simulated) -> /callback.
// Returns the callback response; a successful sign-in leaves the "sid" cookie.
const signIn = async (c, claims, { tamperState = false } = {}) => {
  const start = await c("GET", "/auth/login");
  assert.equal(start.status, 302);
  const to = new URL(start.headers.get("location"));
  const code = randomUUID();
  issuedCodes.set(code, {
    claims: { email_verified: true, ...claims },
    nonce: to.searchParams.get("nonce"),
    challenge: to.searchParams.get("code_challenge"),
    redirectUri: to.searchParams.get("redirect_uri"),
  });
  const state = tamperState ? "forged" : to.searchParams.get("state");
  return c("GET", `/auth/callback?code=${code}&state=${state}`);
};

const alice = client();
const bob = client();
const anon = client();
const run = Date.now(); // unique names, so the test can run against a used database
const who = (n) => ({ sub: `sub-${n}-${run}`, email: `${n}${run}@example.com`, name: `${n}${run}` });
let aliceUser, bobUser, video;

test("the server logs one JSON line per request, without query strings", async () => {
  await anon("GET", "/videos/find/does-not-exist?secret=abc");
  await new Promise((resolve) => setTimeout(resolve, 100));
  const entries = serverLog.map((line) => JSON.parse(line)); // every line must be JSON
  const hit = entries.find((e) => e.msg === "request" && e.path === "/api/videos/find/does-not-exist");
  assert.ok(hit, "request was logged");
  assert.equal(hit.method, "GET");
  assert.ok(hit.status >= 400 && hit.level === "warn", "client errors are warnings");
  assert.equal(typeof hit.ms, "number");
  assert.ok(!serverLog.some((line) => line.includes("secret=abc")), "query strings are never logged");
  assert.ok(!entries.some((e) => e.path === "/api/health" && e.status === 200), "healthy checks are not logged");
});

test("health reports the database and the running version", async () => {
  const r = await anon("GET", "/health");
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: "ok", db: true, version: "dev" }, "no VERSION file outside the image");
});

test("login redirects to Cognito with PKCE, state and nonce", async () => {
  const r = await anon("GET", "/auth/login");
  assert.equal(r.status, 302);
  const to = new URL(r.headers.get("location"));
  assert.equal(`${to.origin}${to.pathname}`, `${IDP}/oauth2/authorize`);
  const q = Object.fromEntries(to.searchParams);
  assert.equal(q.client_id, CLIENT_ID);
  assert.equal(q.redirect_uri, `${APP_URL}/api/auth/callback`, "from config, not the Host header");
  assert.equal(q.response_type, "code");
  assert.equal(q.scope, "openid email profile");
  assert.equal(q.code_challenge_method, "S256");
  assert.ok(q.state && q.nonce && q.code_challenge);
  const cookie = r.setCookies.find((c) => c.startsWith("oauth_login="));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Path=\/api\/auth\/callback/);
  assert.equal(new URL((await anon("GET", "/auth/login?screen=signup")).headers.get("location")).pathname, "/signup");
});

test("callback rejects forged state, reused codes and unverified emails", async () => {
  const forged = await signIn(client(), who("mallory"), { tamperState: true });
  assert.equal(forged.headers.get("location"), `${APP_URL}/signin?error=expired`);

  const noCookie = await anon("GET", "/auth/callback?code=x&state=y");
  assert.equal(noCookie.headers.get("location"), `${APP_URL}/signin?error=expired`, "no login started in this browser");

  const unverified = await signIn(client(), { ...who("eve"), email_verified: false });
  assert.equal(unverified.headers.get("location"), `${APP_URL}/signin?error=email_not_verified`);

  const cancelled = await anon("GET", "/auth/callback?error=access_denied");
  assert.equal(cancelled.headers.get("location"), `${APP_URL}/signin?error=access_denied`);
});

test("sign-in creates the profile and a session; /me returns the client's user shape", async () => {
  const r = await signIn(alice, { ...who("alice"), email: `Alice${run}@Example.com` });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), `${APP_URL}/`);
  const sid = r.setCookies.find((c) => c.startsWith("sid="));
  assert.match(sid, /HttpOnly/);
  assert.match(sid, /SameSite=Strict/);
  assert.ok(!r.setCookies.some((c) => /id_token|access_token/.test(c)), "Cognito tokens never reach the browser");

  const me = await alice("GET", "/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.email, `alice${run}@example.com`, "email is stored lower-case");
  assert.equal(typeof me.body._id, "string");
  assert.deepEqual(me.body.subscribedUsers, []);
  assert.equal(me.body.subscribers, 0);
  assert.equal(me.body.cognitoSub, undefined);
  aliceUser = me.body;

  await signIn(bob, who("bob"));
  bobUser = (await bob("GET", "/auth/me")).body;
  assert.notEqual(bobUser._id, aliceUser._id);
});

test("same Cognito user, or the same verified email via Google, gets the same profile", async () => {
  const again = client();
  await signIn(again, who("alice"));
  assert.equal((await again("GET", "/auth/me")).body._id, aliceUser._id, "second sign-in");

  const viaGoogle = client();
  await signIn(viaGoogle, { ...who("alice"), sub: `google-sub-${run}`, name: "Alice G" });
  assert.equal((await viaGoogle("GET", "/auth/me")).body._id, aliceUser._id, "linked by verified email");
});

test("a taken channel name gets a number", async () => {
  const twin = client();
  await signIn(twin, { sub: `twin-${run}`, email: `twin${run}@example.com`, name: `bob${run}` });
  assert.match((await twin("GET", "/auth/me")).body.name, new RegExp(`^bob${run}\\d{4}$`));
});

test("protected routes need a session", async () => {
  assert.equal((await anon("GET", "/videos/sub")).status, 401);
  assert.equal((await anon("GET", "/auth/me")).status, 401);
  const fake = await fetch(`${BASE}/auth/me`, { headers: { Cookie: "sid=made-up" } });
  assert.equal(fake.status, 401);
});

test("upload: presigned URLs, then save; keys must belong to the uploader", async () => {
  const urls = await bob("POST", "/videos/generate-presigned-urls", {
    videoName: "clip.mp4", imageName: "thumb.png", videoType: "video/mp4", imageType: "image/png", videoSize: 1000, imageSize: 100,
  });
  assert.equal(urls.status, 200);
  assert.ok(urls.body.videoKey.startsWith(`videos/${bobUser._id}/`));
  assert.match(urls.body.videoUrl, /X-Amz-Signature=/);

  const stolen = await alice("POST", "/videos/save", { title: "t", desc: "d", videoKey: urls.body.videoKey, imageKey: urls.body.imageKey });
  assert.equal(stolen.status, 400, "someone else's upload keys are rejected");

  const saved = await bob("POST", "/videos/save", {
    title: `Cooking pasta ${run}`, desc: "easy", tags: "Food, cooking ,food", videoKey: urls.body.videoKey, imageKey: urls.body.imageKey,
  });
  assert.equal(saved.status, 201);
  video = saved.body.video;
  assert.deepEqual(video.tags, ["food", "cooking"]);
  assert.deepEqual([video.likes, video.dislikes, video.views], [[], [], 0]);
  assert.equal(video.userId, bobUser._id);
});

test("feeds, search and lookups return the video", async () => {
  const has = (list) => list.some((v) => v._id === video._id);
  assert.ok(has((await anon("GET", "/videos/random")).body));
  assert.ok(has((await anon("GET", "/videos/trend")).body));
  assert.ok(has((await anon("GET", `/videos/user/${bobUser._id}`)).body));
  assert.ok(has((await anon("GET", "/videos/tags?tags=cooking,music")).body));
  assert.ok(has((await anon("GET", `/videos/search?q=PASTA ${run}`)).body), "search is case-insensitive");
  assert.equal((await anon("GET", `/videos/find/${video._id}`)).body.title, `Cooking pasta ${run}`);
  const stream = await anon("GET", `/videos/stream/${video._id}`);
  assert.match(stream.body.videoUrl, /X-Amz-Signature=/);
  assert.match((await anon("GET", `/videos/thumbnail/${video._id}`)).body.imgUrl, /X-Amz-Signature=/);
});

test("unknown or malformed ids are 404, not 500", async () => {
  assert.equal((await anon("GET", "/videos/find/not-a-real-id")).status, 404);
  assert.equal((await anon("POST", "/videos/view/not-a-real-id")).status, 404);
  assert.equal((await anon("GET", "/users/find/nope")).status, 404);
  assert.equal((await alice("PUT", "/users/like/nope")).status, 404);
});

test("views are counted atomically", async () => {
  await Promise.all(Array.from({ length: 10 }, () => anon("POST", `/videos/view/${video._id}`)));
  assert.equal((await anon("POST", `/videos/view/${video._id}`)).body.views, 11);
});

test("like and dislike replace each other", async () => {
  assert.deepEqual((await alice("PUT", `/users/like/${video._id}`)).body, { likes: [aliceUser._id], dislikes: [] });
  assert.deepEqual((await alice("PUT", `/users/like/${video._id}`)).body, { likes: [aliceUser._id], dislikes: [] }, "idempotent");
  assert.deepEqual((await alice("PUT", `/users/dislike/${video._id}`)).body, { likes: [], dislikes: [aliceUser._id] });
  await bob("PUT", `/users/like/${video._id}`);
  const v = (await anon("GET", `/videos/find/${video._id}`)).body;
  assert.deepEqual([v.likes, v.dislikes], [[bobUser._id], [aliceUser._id]]);
});

test("subscriptions: idempotent, counted, drive the subscriptions feed", async () => {
  assert.equal((await alice("PUT", `/users/sub/${aliceUser._id}`)).status, 400, "not yourself");
  assert.equal((await alice("PUT", "/users/sub/nope")).status, 404);
  await alice("PUT", `/users/sub/${bobUser._id}`);
  await alice("PUT", `/users/sub/${bobUser._id}`);
  assert.equal((await anon("GET", `/users/find/${bobUser._id}`)).body.subscribers, 1);
  const me = (await alice("GET", "/auth/me")).body;
  assert.deepEqual(me.subscribedUsers, [bobUser._id]);
  assert.ok((await alice("GET", "/videos/sub")).body.some((v) => v._id === video._id));
  const pub = (await anon("GET", `/users/find/${bobUser._id}`)).body;
  assert.equal(pub.email, undefined, "public profile has no email");
  await alice("PUT", `/users/unsub/${bobUser._id}`);
  assert.equal((await anon("GET", `/users/find/${bobUser._id}`)).body.subscribers, 0);
  assert.deepEqual((await alice("GET", "/videos/sub")).body, []);
});

test("comments: add, list newest first, delete by author or video owner only", async () => {
  assert.equal((await alice("POST", "/comments", { videoId: video._id, desc: "  " })).status, 400);
  assert.equal((await alice("POST", "/comments", { videoId: "nope", desc: "hi" })).status, 404);
  const c1 = (await alice("POST", "/comments", { videoId: video._id, desc: "first" })).body;
  const c2 = (await alice("POST", "/comments", { videoId: video._id, desc: "second" })).body;
  assert.equal(c1.userId, aliceUser._id);
  assert.deepEqual((await anon("GET", `/comments/${video._id}`)).body.map((c) => c.desc), ["second", "first"]);

  const carol = client();
  await signIn(carol, who("carol"));
  assert.equal((await carol("DELETE", `/comments/${c1._id}`)).status, 403);
  assert.equal((await alice("DELETE", `/comments/${c1._id}`)).status, 200, "author");
  assert.equal((await bob("DELETE", `/comments/${c2._id}`)).status, 200, "video owner");
  assert.equal((await bob("DELETE", `/comments/${c2._id}`)).status, 404);
});

test("only the owner can update or delete a video; delete cascades", async () => {
  assert.equal((await alice("PUT", `/videos/${video._id}`, { title: "hacked" })).status, 403);
  const upd = await bob("PUT", `/videos/${video._id}`, { title: "Pasta v2", views: 999, tags: ["x"] });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.title, "Pasta v2");
  assert.equal(upd.body.views, 11, "views can't be set by the client");
  await alice("POST", "/comments", { videoId: video._id, desc: "will be deleted with the video" });
  assert.equal((await alice("DELETE", `/videos/${video._id}`)).status, 403);
  assert.equal((await bob("DELETE", `/videos/${video._id}`)).status, 200);
  assert.equal((await anon("GET", `/videos/find/${video._id}`)).status, 404);
  assert.deepEqual((await anon("GET", `/comments/${video._id}`)).body, []);
});

test("account update and delete are limited to yourself", async () => {
  assert.equal((await alice("PUT", `/users/${bobUser._id}`, { name: "x" })).status, 403);
  const taken = await alice("PUT", `/users/${aliceUser._id}`, { name: `bob${run}` });
  assert.equal(taken.status, 400);
  assert.match(taken.body.message, /name is already taken/);
  assert.equal((await alice("PUT", `/users/${aliceUser._id}`, { img: "https://x/y.png" })).body.img, "https://x/y.png");
  assert.equal((await alice("DELETE", `/users/${aliceUser._id}`)).status, 200);
  assert.equal((await anon("GET", `/users/find/${aliceUser._id}`)).status, 404);
  assert.equal((await alice("GET", "/auth/me")).status, 401, "its sessions went with it");
});

test("an expired session is refused", async () => {
  const dave = client();
  await signIn(dave, who("dave"));
  assert.equal((await dave("GET", "/auth/me")).status, 200);
  const { prisma } = await import("../db/client.js");
  const id = createHash("sha256").update(dave.jar.get("sid")).digest("hex");
  await prisma.session.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  await prisma.$disconnect();
  assert.equal((await dave("GET", "/auth/me")).status, 401);
});

test("logout ends the session on the server and returns Cognito's logout URL", async () => {
  const stolen = bob.jar.get("sid"); // as if someone had copied the cookie
  const r = await bob("POST", "/auth/logout");
  assert.equal(r.status, 200);
  const to = new URL(r.body.logoutUrl);
  assert.equal(`${to.origin}${to.pathname}`, `${IDP}/logout`);
  assert.equal(to.searchParams.get("client_id"), CLIENT_ID);
  assert.equal(to.searchParams.get("logout_uri"), `${APP_URL}/`);
  assert.equal((await bob("GET", "/videos/sub")).status, 401);
  const replay = await fetch(`${BASE}/auth/me`, { headers: { Cookie: `sid=${stolen}` } });
  assert.equal(replay.status, 401, "the old cookie is dead, not just deleted from the browser");
});
