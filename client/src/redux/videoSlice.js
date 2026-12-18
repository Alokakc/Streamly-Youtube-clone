import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  currentVideo: null,
  loading: false,
  error: false,
};

export const videoSlice = createSlice({
  name: "video",
  initialState,
  reducers: {
    fetchStart: (state) => {
      state.loading = true;
      state.error = false;
    },
    fetchSuccess: (state, action) => {
      state.loading = false;
      state.currentVideo = action.payload;
    },
    fetchFailure: (state) => {
      state.loading = false;
      state.error = true;
    },
    // The server returns the updated lists after a like/dislike.
    setReactions: (state, action) => {
      const { id, likes, dislikes } = action.payload;
      if (state.currentVideo?._id === id) {
        state.currentVideo.likes = likes;
        state.currentVideo.dislikes = dislikes;
      }
    },
    setViews: (state, action) => {
      const { id, views } = action.payload;
      if (state.currentVideo?._id === id) {
        state.currentVideo.views = views;
      }
    },
  },
});

export const { fetchStart, fetchSuccess, fetchFailure, setReactions, setViews } =
  videoSlice.actions;

export default videoSlice.reducer;
