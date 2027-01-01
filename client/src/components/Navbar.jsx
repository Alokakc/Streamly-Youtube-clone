import { useState } from "react";
import styled from "styled-components";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import VideoCallOutlinedIcon from "@mui/icons-material/VideoCallOutlined";
import { logout } from "../redux/userSlice";
import Upload from "./Upload.jsx";
import api from "../api";

const Container = styled.div`
  position: sticky;
  top: 0;
  background-color: ${({ theme }) => theme.bgLighter};
  height: 56px;
  z-index: 1000;
`;

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  padding: 0px 20px;
  position: relative;
`;

const SearchBar = styled.div`
  width: 40%;
  position: absolute;
  left: 0;
  right: 0;
  margin: auto;
  display: flex;
  align-items: center;
`;

const StyledSearchIcon = styled(SearchOutlinedIcon)`
  position: absolute;
  right: 10px; /* Align icon to the right */
  top: 50%;
  transform: translateY(-50%);
  color: #888;
  cursor: pointer;
`;

const Input = styled.input`
  width: 100%;
  padding: 10px;
  font-size: 16px;
  color: #333;
  background-color: transparent;
  border: 1px solid #ccc;
  border-radius: 22px;
  color: ${({ theme }) => theme.text};

  /* Placeholder styling */
  ::placeholder {
    color: #888;
    opacity: 0.8;
  }

  /* Additional hover effect */
  &:hover {
    border-color: #888;
  }
`;

const Button = styled.button`
  padding: 5px 15px; /* 0.3125rem = 5px, 0.9375rem = 15px */
  background-color: transparent;
  border: 1px solid #3ea6ff; /* 0.0625rem = 1px */
  color: #3ea6ff;
  border-radius: 3px; /* 0.1875rem = 3px */
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px; /* 0.3125rem = 5px */
`;

const User = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  color: ${({ theme }) => theme.text};
  cursor: pointer;
`;

const Avatar = styled.img`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: #999;
  cursor: pointer;
`;

const ProfileInfo = styled.div`
  font-weight: 500;
  color: ${({ theme }) => theme.text};
  position: absolute; /* Position the dropdown below the profile image */
  top: 56px; /* Adjust this value to position the dropdown below the image */
  right: 0;
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
  min-width: 200px; /* Width of the dropdown */
  z-index: 1000; /* Ensure it's above other elements */
  border-radius: 5px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  background-color: ${({ theme }) => theme.soft};
`;

const ProfileName = styled.div`
  margin: 5px 0;
  font-size: 14px;
`;
const ProfileEmail = styled.div`
  margin: 5px 0;
  font-size: 14px;
`;
const LogOutButton = styled.div`
  margin: 5px 0;
  font-size: 14px;
  cursor: pointer;
`;

const Navbar = () => {
  const { currentUser } = useSelector((state) => state.user);
  const [profileInfoVisible, setProfileInfoVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Ends our session on the server, then Cognito's own sign-in session (its
  // logout page sends the browser back to the app).
  const handleLogOutEvent = async () => {
    setProfileInfoVisible(false);
    dispatch(logout());
    try {
      const res = await api.post("/auth/logout");
      window.location.assign(res.data.logoutUrl);
    } catch (err) {
      // Even if the server can't be reached, sign out locally.
      console.error("Logout request failed:", err);
      navigate("/");
    }
  };

  const handleSearch = () => {
    const query = q.trim();
    if (!query) return;
    navigate(`/search?q=${encodeURIComponent(query)}`);
    setQ("");
  };

  return (
    <>
      <Container>
        <Wrapper>
          <SearchBar>
            <Input
              placeholder="search..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <StyledSearchIcon onClick={handleSearch} />
          </SearchBar>
          {currentUser ? (
            <>
              <User>
                <VideoCallOutlinedIcon titleAccess="Upload a video" onClick={() => setOpen(true)} />
                <Avatar
                  onClick={() => setProfileInfoVisible((prev) => !prev)}
                  src={currentUser.img || undefined}
                  alt=""
                />
              </User>
              {profileInfoVisible && (
                <ProfileInfo>
                  <ProfileName>{currentUser.name}</ProfileName>
                  <ProfileEmail>{currentUser.email}</ProfileEmail>
                  <LogOutButton onClick={handleLogOutEvent}>Log out</LogOutButton>
                </ProfileInfo>
              )}
            </>
          ) : (
            <Link to="/signin" style={{ textDecoration: "none" }}>
              <Button>
                <AccountCircleOutlinedIcon />
                SIGN IN
              </Button>
            </Link>
          )}
        </Wrapper>
      </Container>
      {open && <Upload setOpen={setOpen} />}
    </>
  );
};

export default Navbar;
