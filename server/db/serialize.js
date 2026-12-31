// Turns database rows into the JSON the React client already expects (the
// shape the API had with MongoDB: "_id", arrays of ids). The client didn't
// have to change when the database did.

// Prisma "include" fragments that load what the serializers need.
export const userInclude = {
  _count: { select: { subscribers: true } },
  subscriptions: { select: { channelId: true } },
};
export const publicUserSelect = {
  id: true,
  name: true,
  img: true,
  _count: { select: { subscribers: true } },
};
export const videoInclude = { reactions: { select: { userId: true, type: true } } };

const idsOf = (reactions = [], type) => reactions.filter((r) => r.type === type).map((r) => r.userId);

// The signed-in user's own account (no password: it is never loaded).
export const toUser = (u) =>
  u && {
    _id: u.id,
    name: u.name,
    email: u.email,
    img: u.img,
    fromGoogle: u.fromGoogle,
    subscribers: u._count?.subscribers ?? 0,
    subscribedUsers: (u.subscriptions ?? []).map((s) => s.channelId),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };

// Anyone's profile: no email, no subscription list.
export const toPublicUser = (u) =>
  u && { _id: u.id, name: u.name, img: u.img, subscribers: u._count?.subscribers ?? 0 };

export const toVideo = (v) =>
  v && {
    _id: v.id,
    userId: v.userId,
    title: v.title,
    desc: v.desc,
    imageKey: v.imageKey,
    videoKey: v.videoKey,
    views: v.views,
    tags: v.tags,
    likes: idsOf(v.reactions, "LIKE"),
    dislikes: idsOf(v.reactions, "DISLIKE"),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };

export const toComment = (c) =>
  c && {
    _id: c.id,
    userId: c.userId,
    videoId: c.videoId,
    desc: c.desc,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
