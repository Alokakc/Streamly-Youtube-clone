import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  currentTheme: true,
};

export const themeSlice = createSlice({
  name: "theme",
  initialState,
  reducers: {
    lightTheme: (state) => {
      state.currentTheme = false;
    },
    darkTheme: (state) => {
      state.currentTheme = true;
    },
  },
});

export const { lightTheme, darkTheme } = themeSlice.actions;

export default themeSlice.reducer;
