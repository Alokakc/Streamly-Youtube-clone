import { useEffect, useState } from "react";
import styled from "styled-components";
import { format } from "timeago.js";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";
import Avatar from "./Avatar";

const Container = styled.div`
  display: flex;
  gap: 12px;
  margin: 20px 0;
`;

const Body = styled.div`
  flex: 1;
  min-width: 0;
  color: ${({ theme }) => theme.text};
`;

const Name = styled.div`
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 4px;
`;

const Date = styled.span`
  font-size: 12px;
  font-weight: 400;
  color: ${({ theme }) => theme.textSoft};
  margin-left: 6px;
`;

const Text = styled.p`
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const More = styled.div`
  position: relative;
  flex: 0 0 auto;
`;

const MoreButton = styled.button`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-top: -6px;
  border: none;
  border-radius: 50%;
  background: none;
  color: ${({ theme }) => theme.text};
  cursor: pointer;
`;

const Dropdown = styled.button`
  position: absolute;
  top: 32px;
  right: 0;
  z-index: 10;
  padding: 10px 16px;
  white-space: nowrap;
  border: none;
  border-radius: 10px;
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
  font-size: 14px;
  cursor: pointer;
`;

const Comment = ({ comment, videoOwnerId, onDelete }) => {
  const [channel, setChannel] = useState({});
  const [showMenu, setShowMenu] = useState(false);
  const { currentUser } = useSelector((state) => state.user);

  // The comment's author and the video's owner may delete it (same rule as the server).
  const canDelete =
    !!currentUser &&
    (currentUser._id === comment.userId || currentUser._id === videoOwnerId);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/users/find/${comment.userId}`)
      .then((res) => !cancelled && setChannel(res.data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [comment.userId]);

  const handleDelete = async () => {
    setShowMenu(false);
    try {
      await api.delete(`/comments/${comment._id}`);
      onDelete?.();
    } catch (error) {
      alert(getErrorMessage(error, "Could not delete the comment"));
    }
  };

  return (
    <Container>
      <Avatar src={channel.img} name={channel.name} size={40} />
      <Body>
        <Name>
          {channel.name || "Deleted user"}
          <Date>{format(comment.createdAt)}</Date>
        </Name>
        <Text>{comment.desc}</Text>
      </Body>
      {canDelete && (
        <More>
          <MoreButton type="button" aria-label="Comment actions" onClick={() => setShowMenu((prev) => !prev)}>
            <MoreVertIcon fontSize="small" />
          </MoreButton>
          {showMenu && (
            <Dropdown type="button" onClick={handleDelete}>
              Delete
            </Dropdown>
          )}
        </More>
      )}
    </Container>
  );
};

export default Comment;
