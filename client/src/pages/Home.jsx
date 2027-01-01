import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import Card from "../components/Card";
import api, { getErrorMessage } from "../api";
import { removeFromHistory } from "../redux/historySlice";
import Message from "../components/Message";
import VideoGrid, { Heading } from "../components/VideoGrid";


const HEADINGS = {
  trend: "Trending",
  sub: "Subscriptions",
  library: "Your videos",
  history: "Watch history",
};

// One page for every video feed: random, trend, sub, library, history and tag.
const Home = ({ type }) => {
  const { tag } = useParams();
  const dispatch = useDispatch();
  const { currentUser } = useSelector((state) => state.user);
  const historyVideos = useSelector((state) => state.history.videos);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const needsLogin = (type === "sub" || type === "library") && !currentUser;

  const fetchVideos = useCallback(async () => {
    if (type === "history" || needsLogin) {
      setLoading(false);
      return;
    }
    const requests = {
      sub: () => api.get("/videos/sub"),
      library: () => api.get(`/videos/user/${currentUser?._id}`),
      tag: () => api.get("/videos/tags", { params: { tags: tag } }),
    };
    setLoading(true);
    setError("");
    try {
      const res = await (requests[type] || (() => api.get(`/videos/${type}`)))();
      setVideos(res.data);
    } catch (err) {
      setVideos([]);
      setError(getErrorMessage(err, "Could not load videos"));
    } finally {
      setLoading(false);
    }
  }, [type, tag, needsLogin, currentUser?._id]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  const list = type === "history" ? historyVideos : videos;
  const heading = type === "tag" ? tag : HEADINGS[type];

  const removeVideo = (id) => {
    setVideos((prev) => prev.filter((v) => v._id !== id));
    dispatch(removeFromHistory(id));
  };

  let message = null;
  if (needsLogin) {
    message = (
      <>
        <Link to="/signin">Sign in</Link> to see{" "}
        {type === "sub" ? "videos from channels you follow" : "your uploads"}.
      </>
    );
  } else if (error) {
    message = error;
  } else if (loading) {
    message = "Loading…";
  } else if (list.length === 0) {
    message = type === "history" ? "Videos you watch will show up here." : "No videos here yet.";
  }

  return (
    <VideoGrid>
      {heading && <Heading>{heading}</Heading>}
      {message ? (
        <Message>{message}</Message>
      ) : (
        list.map((video) => <Card key={video._id} video={video} onDelete={removeVideo} />)
      )}
    </VideoGrid>
  );
};

export default Home;
