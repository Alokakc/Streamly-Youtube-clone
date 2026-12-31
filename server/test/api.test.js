// End-to-end API test against a real PostgreSQL: starts the server (which
// applies the migrations), then exercises every endpoint the client uses.
//
//   DATABASE_URL=postgresql://... npm test      (the database must be empty or disposable)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}/api`;
let server;

before(async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must point at a disposable test database");
  server = spawn(process.execPath, ["index.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: "test",
      ACCESS_TOKEN_SECRET: "test-secret",
      AWS_REGION: "ap-south-1",
      S3_BUCKET_NAME: "test-bucket",
      AWS_ACCESS_KEY_ID: "test", // only used to sign URLs locally
      AWS_SECRET_ACCESS_KEY: "test",
      AWS_ENDPOINT_URL_S3: "http://127.0.0.1:9", // S3 calls (video delete) never leave the machine
    },
    stdio: ["ignore", "inherit", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not become healthy");
});

after(() => server?.kill("SIGTERM"));

// A tiny client that keeps its auth cookie, like a browser.
const client = () => {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
};

const alice = client();
const bob = client();
const anon = client();
const run = Date.now(); // unique names, so the test can run against a used database
let aliceUser, bobUser, video;

test("health reports the database", async () => {
  const r = await anon("GET", "/health");
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: "ok", db: true });
});

test("sign-up validates and enforces unique email and name", async () => {
  assert.equal((await anon("POST", "/auth/signup", { name: "x" })).status, 400);
  const ok = await anon("POST", "/auth/signup", { name: `alice${run}`, email: `Alice${run}@Example.com`, password: "secret1" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.email, `alice${run}@example.com`, "email is stored lower-case");
  assert.equal(ok.body.password, undefined, "password hash is never returned");
  assert.equal((await anon("POST", "/auth/signup", { name: "other", email: `alice${run}@example.com`, password: "secret1" })).status, 400);
  const dupName = await anon("POST", "/auth/signup", { name: `alice${run}`, email: `x${run}@example.com`, password: "secret1" });
  assert.equal(dupName.status, 400);
  assert.match(dupName.body.message, /username/);
  assert.equal((await anon("POST", "/auth/signup", { name: `bob${run}`, email: `bob${run}@example.com`, password: "secret2" })).status, 201);
});

test("sign-in sets the cookie and returns the client's user shape", async () => {
  assert.equal((await alice("POST", "/auth/signin", { email: `alice${run}@example.com`, password: "wrong!" })).status, 401);
  const r = await alice("POST", "/auth/signin", { email: `alice${run}@example.com`, password: "secret1" });
  assert.equal(r.status, 200);
  assert.equal(r.body.password, undefined);
  assert.equal(typeof r.body._id, "string");
  assert.deepEqual(r.body.subscribedUsers, []);
  assert.equal(r.body.subscribers, 0);
  aliceUser = r.body;
  bobUser = (await bob("POST", "/auth/signin", { email: `bob${run}@example.com`, password: "secret2" })).body;
});

test("protected routes need a session", async () => {
  assert.equal((await anon("GET", "/videos/sub")).status, 401);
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
  const me = (await alice("POST", "/auth/signin", { email: `alice${run}@example.com`, password: "secret1" })).body;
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
  await carol("POST", "/auth/signup", { name: `carol${run}`, email: `carol${run}@example.com`, password: "secret3" });
  await carol("POST", "/auth/signin", { email: `carol${run}@example.com`, password: "secret3" });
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
});

test("Google sign-in rejects a missing token", async () => {
  assert.equal((await anon("POST", "/auth/google", {})).status, 401);
});

test("logout clears the session", async () => {
  await bob("POST", "/auth/logout");
  assert.equal((await bob("GET", "/videos/sub")).status, 401);
});
