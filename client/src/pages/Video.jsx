import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOffAltOutlinedIcon from "@mui/icons-material/ThumbDownOffAltOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ReplyOutlinedIcon from "@mui/icons-material/ReplyOutlined";
import Comments from "../components/Comments";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "timeago.js";
import {
  fetchStart,
  fetchSuccess,
  fetchFailure,
  setReactions,
  setViews,
} from "../redux/videoSlice";
import { subscription } from "../redux/userSlice";
import { addToHistory } from "../redux/historySlice";
import Recommendation from "../components/Recommendation";
import api, { getErrorMessage } from "../api";
import Message from "../components/Message";
import Avatar from "../components/Avatar";
import { media } from "../utils/media";

const Container = styled.div`
  display: flex;
  gap: 24px;
  max-width: 1760px;
  margin: 0 auto;

  @media (max-width: 1099px) {
    flex-direction: column;
    gap: 16px;
  }
`;

const Content = styled.div`
  flex: 1;
  min-width: 0;
`;

const Side = styled.aside`
  flex: 0 0 402px;
  min-width: 0;

  @media (max-width: 1099px) {
    flex: none;
  }
  &:empty {
    display: none; /* no other videos: the player gets the full width */
  }
`;

// Black 16:9 box; on phones it spans the full width and (held upright) stays
// pinned under the top bar while the page scrolls.
const Player = styled.div`
  background: #000;
  border-radius: 12px;
  overflow: hidden;

  video {
    width: 100%;
    aspect-ratio: 16 / 9;
    max-height: calc(100dvh - 56px - 160px);
    background: #000;
  }

  ${media.phone} {
    margin: -12px -12px 0;
    border-radius: 0;
  }
  @media (max-width: 699px) and (orientation: portrait) {
    position: sticky;
    top: 56px;
    z-index: 900;
  }
`;

const Title = styled.h1`
  margin-top: 12px;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
  color: ${({ theme }) => theme.text};
  overflow-wrap: anywhere;

  ${media.phone} {
    font-size: 18px;
  }
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
`;

const Channel = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  color: ${({ theme }) => theme.text};
`;

const ChannelText = styled.div`
  min-width: 0;
  line-height: 1.3;

  strong {
    display: block;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  span {
    font-size: 12px;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const Subscribe = styled.button`
  flex: 0 0 auto;
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 999px;
  background-color: ${({ $on, theme }) => ($on ? theme.soft : theme.text)};
  color: ${({ $on, theme }) => ($on ? theme.text : theme.bg)};
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
`;

// Like / dislike / share: one row; scrolls sideways on narrow phones.
const Actions = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }

  ${media.phone} {
    width: 100%;
  }
`;

const Pill = styled.button`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 999px;
  background-color: ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;

  svg {
    font-size: 20px;
  }
  &:active {
    filter: brightness(1.2);
  }
`;

const DescriptionBox = styled.div`
  margin: 12px 0 24px;
  padding: 12px;
  border-radius: 12px;
  background-color: ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  font-size: 14px;
  line-height: 1.5;

  strong {
    font-weight: 500;
  }
  p {
    margin-top: 4px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;

const Video = () => {
  const { currentUser } = useSelector((state) => state.user);
  const { currentVideo } = useSelector((state) => state.video);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id: path } = useParams();
  const [channel, setChannel] = useState({});
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const countedView = useRef(null);

  // Only show the stored video once it is the one in the URL.
  const video = currentVideo?._id === path ? currentVideo : null;

  useEffect(() => {
    let cancelled = false;
    setError("");
    setChannel({});

    const fetchData = async () => {
      dispatch(fetchStart());
      try {
        const videoRes = await api.get(`/videos/stream/${path}`);
        if (cancelled) return;
        dispatch(fetchSuccess(videoRes.data));
        dispatch(addToHistory(videoRes.data));

        const channelRes = await api.get(`/users/find/${videoRes.data.userId}`);
        if (!cancelled) setChannel(channelRes.data);
      } catch (err) {
        if (cancelled) return;
        if (err.config?.url?.startsWith("/videos/")) {
          dispatch(fetchFailure());
          setError(getErrorMessage(err, "Could not load this video"));
        }
      }
    };
    fetchData();

    return () => {
      cancelled = true;
    };
  }, [path, dispatch]);

  // Count one view per visit to a video (the ref also stops React StrictMode
  // from counting twice in development).
  useEffect(() => {
    if (countedView.current === path) return;
    countedView.current = path;
    api
      .post(`/videos/view/${path}`)
      .then((res) => dispatch(setViews({ id: path, views: res.data.views })))
      .catch(() => {});
  }, [path, dispatch]);

  const requireLogin = () => {
    if (currentUser) return true;
    navigate("/signin");
    return false;
  };

  const handleReaction = async (kind) => {
    if (!requireLogin()) return;
    try {
      const res = await api.put(`/users/${kind}/${video._id}`);
      dispatch(setReactions({ id: video._id, ...res.data }));
    } catch (err) {
      alert(getErrorMessage(err, "Something went wrong, please try again."));
    }
  };

  const isOwnChannel = currentUser?._id === channel._id;
  const isSubscribed = !!currentUser?.subscribedUsers?.includes(channel._id);

  const handleSubscribe = async () => {
    if (!requireLogin() || !channel._id || isOwnChannel) return;
    try {
      await api.put(`/users/${isSubscribed ? "unsub" : "sub"}/${channel._id}`);
      dispatch(subscription(channel._id));
      setChannel((prev) => ({
        ...prev,
        subscribers: Math.max(0, (prev.subscribers || 0) + (isSubscribed ? -1 : 1)),
      }));
    } catch (err) {
      alert(getErrorMessage(err, "Could not update your subscription"));
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", window.location.href);
    }
  };

  if (error) return <Message>{error}</Message>;
  if (!video) return <Message>Loading…</Message>;

  const liked = !!currentUser && video.likes?.includes(currentUser._id);
  const disliked = !!currentUser && video.dislikes?.includes(currentUser._id);

  return (
    <Container>
      <Content>
        <Player>
          <video src={video.videoUrl} autoPlay controls playsInline />
        </Player>
        <Title>{video.title}</Title>
        <Row>
          <Channel>
            <Avatar src={channel.img} name={channel.name} size={40} />
            <ChannelText>
              <strong>{channel.name}</strong>
              <span>
                {channel.subscribers ?? 0} subscriber{channel.subscribers === 1 ? "" : "s"}
              </span>
            </ChannelText>
            {!isOwnChannel && (
              <Subscribe type="button" $on={isSubscribed} onClick={handleSubscribe}>
                {isSubscribed ? "Subscribed" : "Subscribe"}
              </Subscribe>
            )}
          </Channel>
          <Actions>
            <Pill type="button" aria-pressed={liked} onClick={() => handleReaction("like")}>
              {liked ? <ThumbUpIcon /> : <ThumbUpOutlinedIcon />} {video.likes?.length || 0}
            </Pill>
            <Pill type="button" aria-pressed={disliked} onClick={() => handleReaction("dislike")}>
              {disliked ? <ThumbDownIcon /> : <ThumbDownOffAltOutlinedIcon />} Dislike
            </Pill>
            <Pill type="button" onClick={handleShare}>
              <ReplyOutlinedIcon style={{ transform: "scaleX(-1)" }} /> {copied ? "Link copied!" : "Share"}
            </Pill>
          </Actions>
        </Row>
        <DescriptionBox>
          <strong>
            {video.views} view{video.views === 1 ? "" : "s"} • {format(video.createdAt)}
          </strong>
          {video.desc && <p>{video.desc}</p>}
        </DescriptionBox>
        <Comments videoId={video._id} videoOwnerId={video.userId} />
      </Content>
      <Side>
        <Recommendation tags={video.tags} currentId={video._id} />
      </Side>
    </Container>
  );
};

export default Video;
