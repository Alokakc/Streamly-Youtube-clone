import { useCallback, useEffect, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import Comment from "./Comment";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";
import Avatar from "./Avatar";

const Container = styled.section`
  margin-bottom: 24px;
`;

const Count = styled.h2`
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 16px;
  color: ${({ theme }) => theme.text};
`;

const NewComment = styled.form`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 8px;
`;

const Field = styled.div`
  flex: 1;
  min-width: 0;
`;

const Input = styled.input`
  width: 100%;
  padding: 8px 0;
  border: none;
  border-bottom: 1px solid ${({ theme }) => theme.soft};
  background-color: transparent;
  outline: none;
  color: ${({ theme }) => theme.text};
  font-size: 16px; /* no zoom-on-focus on iPhones */

  &:focus {
    border-bottom-color: ${({ theme }) => theme.text};
  }
`;

const Buttons = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
`;

const Button = styled.button`
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 999px;
  background-color: ${({ $ghost }) => ($ghost ? "transparent" : "#3ea6ff")};
  color: ${({ $ghost, theme }) => ($ghost ? theme.text : "#0f0f0f")};
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

const Comments = ({ videoId, videoOwnerId }) => {
  const { currentUser } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const [comments, setComments] = useState([]);
  const [desc, setDesc] = useState("");
  const [posting, setPosting] = useState(false);
  const [focused, setFocused] = useState(false);

  const fetchComments = useCallback(async () => {
    try {
      const res = await api.get(`/comments/${videoId}`);
      setComments(res.data);
    } catch {
      setComments([]);
    }
  }, [videoId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleComment = async (e) => {
    e?.preventDefault();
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
      setFocused(false);
      fetchComments();
    } catch (error) {
      alert(getErrorMessage(error, "Could not post your comment"));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Container>
      <Count>
        {comments.length} comment{comments.length === 1 ? "" : "s"}
      </Count>
      <NewComment onSubmit={handleComment}>
        <Avatar src={currentUser?.img} name={currentUser?.name} size={40} />
        <Field>
          <Input
            value={desc}
            enterKeyHint="send"
            onChange={(e) => setDesc(e.target.value)}
            onFocus={() => (currentUser ? setFocused(true) : navigate("/signin"))}
            placeholder={currentUser ? "Add a comment…" : "Sign in to comment"}
            aria-label="Add a comment"
          />
          {focused && (
            <Buttons>
              <Button type="button" $ghost onClick={() => (setDesc(""), setFocused(false))}>
                Cancel
              </Button>
              <Button type="submit" disabled={posting || !desc.trim()}>
                {posting ? "Posting…" : "Comment"}
              </Button>
            </Buttons>
          )}
        </Field>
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
