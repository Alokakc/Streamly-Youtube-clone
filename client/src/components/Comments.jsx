import React, { useCallback, useEffect, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import Comment from "./Comment";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";

const Container = styled.div``;

const NewComment = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Avater = styled.img`
  width: 50px;
  height: 50px;
  border-radius: 50%;
`;

const Input = styled.input`
  padding: 10px;
  border: none;
  border-bottom: 1px solid ${({ theme }) => theme.soft};
  background-color: transparent;
  outline: none;
  width: 100%;
  color: ${({ theme }) => theme.text};
`;

const Button = styled.button`
  background-color: #cc1a00;
  font-weight: 500;
  color: white;
  border: none;
  border-radius: 3px;
  height: max-content;
  padding: 10px 15px;
  cursor: pointer;
  min-width: 110px;
  text-align: center;
`;

const Comments = ({ videoId, videoOwnerId }) => {
  const { currentUser } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const [comments, setComments] = useState([]);
  const [desc, setDesc] = useState("");
  const [posting, setPosting] = useState(false);

  const fetchComments = useCallback(async () => {
    try {
      const res = await api.get(`/comments/${videoId}`);
      setComments(res.data);
    } catch (error) {
      setComments([]);
    }
  }, [videoId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleComment = async () => {
    if (!currentUser) {
      navigate("/signin");
      return;
    }
    // `posting` also guards the Enter key, so holding/pressing Enter can't post twice.
    if (!desc.trim() || posting) return;

    setPosting(true);
    try {
      await api.post("/comments", { desc, videoId });
      setDesc("");
      fetchComments();
    } catch (error) {
      alert(getErrorMessage(error, "Could not post your comment"));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Container>
      <NewComment>
        {currentUser?.img && <Avater src={currentUser.img} alt=""></Avater>}
        <Input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleComment()}
          placeholder={currentUser ? "Add a comment..." : "Sign in to comment"}
        ></Input>
        <Button onClick={handleComment} disabled={posting}>
          {posting ? "Posting..." : "Comment"}
        </Button>
      </NewComment>
      {comments.map((comment) => (
        <Comment
          key={comment._id}
          comment={comment}
          videoOwnerId={videoOwnerId}
          onDelete={fetchComments}
        />
      ))}
    </Container>
  );
};

export default Comments;
