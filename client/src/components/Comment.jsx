import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { format } from "timeago.js";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";

const Container = styled.div`
  display: flex;
  gap: 10px;
  margin: 30px 0px;
  width: 100%;
`;

const Wrapper = styled.div`
  display: flex;
  justify-content: space-between;
  flex: 1;
`;

const Avater = styled.img`
  width: 50px;
  height: 50px;
  border-radius: 50%;
`;

const Details = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: ${({ theme }) => theme.text};
`;

const Name = styled.span`
  font-size: 13px;
  font-weight: 500;
`;

const Date = styled.span`
  font-size: 12px;
  font-weight: 400;
  color: ${({ theme }) => theme.textSoft};
  margin-left: 5px;
`;

const Text = styled.span`
  font-size: 14px;
`;

const Menu = styled.div`
  position: absolute;
  background-color: ${({ theme }) => theme.bg};
  border: 1px solid lightgray;
  padding: 5px 10px;
  color: ${({ theme }) => theme.text};   
  top: 30px;
  right: 0;
  z-index: 10;
  box-shadow: 0px 2px 6px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  border-radius: 3px;
`;

const IconWrapper = styled.div`
  position: relative;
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
      <Avater src={channel.img || undefined} alt=""></Avater>
      <Wrapper>
        <Details>
          <Name>
            {channel.name || "Deleted user"} <Date>{format(comment.createdAt)}</Date>
          </Name>
          <Text>{comment.desc}</Text>
        </Details>
        {canDelete && (
          <IconWrapper>
            <MoreVertIcon onClick={() => setShowMenu((prev) => !prev)} />
            {showMenu && <Menu onClick={handleDelete}>Delete</Menu>}
          </IconWrapper>
        )}
      </Wrapper>
    </Container>
  );
};

export default Comment;
