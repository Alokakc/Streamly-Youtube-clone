import { useEffect, useState } from "react";
import styled from "styled-components";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../api";
import { media } from "../utils/media";

const Container = styled.div`
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: rgba(0, 0, 0, 0.65);

  ${media.phone} {
    padding: 0;
  }
`;

const Wrapper = styled.div`
  position: relative;
  width: 100%;
  max-width: 600px;
  max-height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 24px;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};

  ${media.phone} {
    height: 100%;
    max-width: none;
    border-radius: 0;
    padding: 16px 16px calc(24px + env(safe-area-inset-bottom));
  }
`;

const Close = styled.button`
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: none;
  color: inherit;
  cursor: pointer;
`;

const Title = styled.h1`
  font-size: 20px;
  font-weight: 700;
  padding-right: 40px;
`;

const Input = styled.input`
  width: 100%;
  border: 1px solid ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  border-radius: 8px;
  padding: 12px;
  background-color: transparent;
  font-size: 16px;

  &::file-selector-button {
    margin-right: 12px;
    padding: 6px 14px;
    border: none;
    border-radius: 999px;
    background-color: ${({ theme }) => theme.soft};
    color: ${({ theme }) => theme.text};
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }
`;

const Desc = styled.textarea`
  width: 100%;
  border: 1px solid ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  border-radius: 8px;
  padding: 12px;
  background-color: transparent;
  font-size: 16px;
  resize: vertical;
`;

const Button = styled.button`
  height: 44px;
  margin-top: 4px;
  border: none;
  border-radius: 999px;
  background-color: #3ea6ff;
  color: #0f0f0f;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
  }
`;

const Label = styled.label`
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
  margin-bottom: -8px;
`;

const MAX_VIDEO_MB = 500;
const MAX_IMAGE_MB = 5;

const Upload = ({ setOpen }) => {
  const [img, setImg] = useState(null);
  const [video, setVideo] = useState(null);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [tags, setTags] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  // The page behind the dialog must not scroll.
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const validate = () => {
    if (!video || !img || !title.trim() || !desc.trim()) {
      return "Please fill all fields and choose a video and a thumbnail.";
    }
    if (!video.type.startsWith("video/")) return "The video file must be a video.";
    if (!img.type.startsWith("image/")) return "The thumbnail must be an image.";
    if (video.size > MAX_VIDEO_MB * 1024 * 1024) return `Videos must be under ${MAX_VIDEO_MB} MB.`;
    if (img.size > MAX_IMAGE_MB * 1024 * 1024) return `Thumbnails must be under ${MAX_IMAGE_MB} MB.`;
    return null;
  };

  const handleUpload = async () => {
    const problem = validate();
    if (problem) {
      alert(problem);
      return;
    }

    setIsLoading(true);
    try {
      // Step 1: ask the server for short-lived S3 upload URLs
      const presignedRes = await api.post("/videos/generate-presigned-urls", {
        videoName: video.name,
        imageName: img.name,
        videoType: video.type,
        imageType: img.type,
        videoSize: video.size,
        imageSize: img.size,
      });
      const { videoUrl, imageUrl, videoKey, imageKey } = presignedRes.data;

      // Step 2: upload both files straight to S3 (plain axios: no cookies to AWS)
      await Promise.all([
        axios.put(videoUrl, video, { headers: { "Content-Type": video.type } }),
        axios.put(imageUrl, img, { headers: { "Content-Type": img.type } }),
      ]);

      // Step 3: save the video's details
      const saveRes = await api.post("/videos/save", { title, desc, tags, videoKey, imageKey });

      setOpen(false);
      navigate(`/video/${saveRes.data.video._id}`);
    } catch (error) {
      console.error("Upload error:", error);
      alert(getErrorMessage(error, "Upload failed. Please try again."));
      setIsLoading(false);
    }
  };

  return (
    <Container>
      <Wrapper>
        <Close type="button" aria-label="Close" onClick={() => !isLoading && setOpen(false)}>
          <CloseOutlinedIcon />
        </Close>
        <Title>Upload a New Video</Title>
        <Label>Video (max {MAX_VIDEO_MB} MB):</Label>
        <Input type="file" accept="video/*" onChange={(e) => setVideo(e.target.files[0])} />
        <Input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Desc
          placeholder="Description"
          rows={5}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <Input
          type="text"
          placeholder="Separate the tags with commas, e.g. music, gaming"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
        <Label>Thumbnail image (max {MAX_IMAGE_MB} MB):</Label>
        <Input type="file" accept="image/*" onChange={(e) => setImg(e.target.files[0])} />
        <Button onClick={handleUpload} disabled={isLoading}>
          {isLoading ? "Uploading..." : "Upload"}
        </Button>
      </Wrapper>
    </Container>
  );
};

export default Upload;
