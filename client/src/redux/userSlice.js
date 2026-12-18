import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  currentUser: null,
  loading: false,
  error: false,
};

export const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    loginStart: (state) => {
      state.loading = true;
      state.error = false;
    },
    loginSuccess: (state, action) => {
      state.loading = false;
      state.error = false;
      state.currentUser = action.payload;
    },
    loginFailure: (state) => {
      state.loading = false;
      state.error = true;
    },
    logout: (state) => {
      state.currentUser = null;
      state.loading = false;
      state.error = false;
    },
    // Toggles a channel in the user's subscriptions (after the server agreed).
    subscription: (state, action) => {
      if (!state.currentUser) return;
      const list = state.currentUser.subscribedUsers || [];
      state.currentUser.subscribedUsers = list.includes(action.payload)
        ? list.filter((channelId) => channelId !== action.payload)
        : [...list, action.payload];
    },
  },
});

export const { loginStart, loginSuccess, loginFailure, logout, subscription } =
  userSlice.actions;

export default userSlice.reducer;
