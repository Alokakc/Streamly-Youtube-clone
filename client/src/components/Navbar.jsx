import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import VideoCallOutlinedIcon from "@mui/icons-material/VideoCallOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../redux/userSlice";
import Upload from "./Upload.jsx";
import Logo, { IconButton } from "./Logo";
import Avatar from "./Avatar";
import { media } from "../utils/media";
import api from "../api";

const Container = styled.header`
  position: sticky;
  top: 0;
  z-index: 1000;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 16px;
  background-color: ${({ theme }) => theme.bg};

  ${media.phone} {
    gap: 4px;
    padding: 0 4px 0 0;
  }
`;

// Desktop/tablet: always visible in the middle. Phone: hidden until the search
// icon is tapped, then it takes over the whole bar.
const SearchForm = styled.form`
  flex: 0 1 640px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;

  ${media.phone} {
    display: ${({ $open }) => ($open ? "flex" : "none")};
    position: absolute;
    inset: 0;
    padding: 0 8px 0 4px;
    background-color: ${({ theme }) => theme.bg};
  }
`;

const BackButton = styled(IconButton)`
  ${media.notPhone} {
    display: none;
  }
`;

const SearchField = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  height: 40px;
  border: 1px solid ${({ theme }) => theme.soft};
  border-radius: 999px;
  overflow: hidden;

  &:focus-within {
    border-color: #1c62b9;
  }
`;

const Input = styled.input`
  flex: 1;
  min-width: 0;
  padding: 0 16px;
  border: none;
  outline: none;
  background: transparent;
  color: ${({ theme }) => theme.text};
  font-size: 16px; /* 16px stops iPhones zooming in on focus */

  &::placeholder {
    color: ${({ theme }) => theme.textSoft};
  }
  &::-webkit-search-cancel-button {
    display: none;
  }
`;

const SearchButton = styled.button`
  width: 60px;
  display: grid;
  place-items: center;
  border: none;
  border-left: 1px solid ${({ theme }) => theme.soft};
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};
  cursor: pointer;

  ${media.phone} {
    width: 48px;
  }
`;

const Right = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;

  ${media.phone} {
    gap: 0;
  }
`;

const PhoneOnly = styled.span`
  display: contents;
  ${media.notPhone} {
    display: none;
  }
`;

const SignInButton = styled(Link)`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px 0 8px;
  border: 1px solid ${({ theme }) => theme.soft};
  border-radius: 999px;
  color: #3ea6ff;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;

  ${media.phone} {
    margin-right: 8px;
  }
`;

const AvatarButton = styled.button`
  border: none;
  background: none;
  padding: 4px;
  cursor: pointer;
  border-radius: 50%;
`;

const ProfileMenu = styled.div`
  position: absolute;
  top: 52px;
  right: 12px;
  width: min(300px, calc(100vw - 24px));
  padding: 8px 0;
  border-radius: 12px;
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};
  box-shadow: 0 4px 32px rgba(0, 0, 0, 0.35);
  z-index: 1100;
`;

const ProfileHead = styled.div`
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px 16px 14px;
  border-bottom: 1px solid ${({ theme }) => theme.soft};
  min-width: 0;

  div {
    min-width: 0;
  }
  strong {
    display: block;
    font-weight: 500;
  }
  span {
    display: block;
    font-size: 13px;
    color: ${({ theme }) => theme.textSoft};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const MenuButton = styled.button`
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 44px;
  padding: 0 16px;
  border: none;
  background: none;
  color: inherit;
  font-size: 14px;
  cursor: pointer;
  text-align: left;

  &:active {
    background-color: ${({ theme }) => theme.soft};
  }
  ${media.hover} {
    &:hover {
      background-color: ${({ theme }) => theme.soft};
    }
  }
`;

const Navbar = ({ onMenuClick }) => {
  const { currentUser } = useSelector((state) => state.user);
  const [profileOpen, setProfileOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // phones only
  const [q, setQ] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const profileRef = useRef(null);

  // Keep the box in step with the URL (e.g. back button on a search page).
  useEffect(() => {
    setQ(location.pathname === "/search" ? new URLSearchParams(location.search).get("q") || "" : "");
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  // A tap anywhere else, or Escape, closes the profile menu.
  useEffect(() => {
    if (!profileOpen) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !profileRef.current?.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [profileOpen]);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  // Ends our session on the server, then Cognito's own sign-in session (its
  // logout page sends the browser back to the app).
  const handleLogOut = async () => {
    setProfileOpen(false);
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

  const handleSearch = (e) => {
    e.preventDefault();
    const query = q.trim();
    if (!query) return;
    inputRef.current?.blur(); // closes the phone keyboard
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <>
      <Container>
        <Logo onMenuClick={onMenuClick} />

        <SearchForm $open={searchOpen} onSubmit={handleSearch} role="search">
          <BackButton type="button" aria-label="Close search" onClick={() => setSearchOpen(false)}>
            <ArrowBackIcon />
          </BackButton>
          <SearchField>
            <Input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              placeholder="Search"
              aria-label="Search videos"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <SearchButton type="submit" aria-label="Search">
              <SearchOutlinedIcon />
            </SearchButton>
          </SearchField>
        </SearchForm>

        <Right>
          <PhoneOnly>
            <IconButton type="button" aria-label="Search" onClick={() => setSearchOpen(true)}>
              <SearchOutlinedIcon />
            </IconButton>
          </PhoneOnly>
          {currentUser ? (
            <>
              <IconButton type="button" aria-label="Upload a video" title="Upload a video" onClick={() => setUploadOpen(true)}>
                <VideoCallOutlinedIcon />
              </IconButton>
              <div ref={profileRef}>
                <AvatarButton type="button" aria-label="Account" aria-expanded={profileOpen} onClick={() => setProfileOpen((v) => !v)}>
                  <Avatar src={currentUser.img} name={currentUser.name} size={32} />
                </AvatarButton>
                {profileOpen && (
                  <ProfileMenu>
                    <ProfileHead>
                      <Avatar src={currentUser.img} name={currentUser.name} size={40} />
                      <div>
                        <strong>{currentUser.name}</strong>
                        <span>{currentUser.email}</span>
                      </div>
                    </ProfileHead>
                    <MenuButton type="button" onClick={handleLogOut}>
                      <LogoutIcon fontSize="small" /> Sign out
                    </MenuButton>
                  </ProfileMenu>
                )}
              </div>
            </>
          ) : (
            <SignInButton to="/signin">
              <AccountCircleOutlinedIcon />
              Sign in
            </SignInButton>
          )}
        </Right>
      </Container>
      {uploadOpen && <Upload setOpen={setUploadOpen} />}
    </>
  );
};

export default Navbar;
