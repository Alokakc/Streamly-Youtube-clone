import { createSlice } from "@reduxjs/toolkit";
import { logout } from "./userSlice";

const MAX_HISTORY = 50;

// Watch history is kept in this browser (persisted by redux-persist).
const initialState = {
  videos: [],
};

export const historySlice = createSlice({
  name: "history",
  initialState,
  reducers: {
    addToHistory: (state, action) => {
      const { _id, userId, title, views, createdAt } = action.payload;
      state.videos = [
        { _id, userId, title, views, createdAt },
        ...state.videos.filter((video) => video._id !== _id),
      ].slice(0, MAX_HISTORY);
    },
    removeFromHistory: (state, action) => {
      state.videos = state.videos.filter((video) => video._id !== action.payload);
    },
    clearHistory: (state) => {
      state.videos = [];
    },
  },
  extraReducers: (builder) => {
    // Don't leave one person's history behind for the next person on this browser.
    builder.addCase(logout, (state) => {
      state.videos = [];
    });
  },
});

export const { addToHistory, removeFromHistory, clearHistory } = historySlice.actions;

export default historySlice.reducer;
