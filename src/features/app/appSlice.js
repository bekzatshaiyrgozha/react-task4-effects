import { createSlice, isRejectedWithValue } from "@reduxjs/toolkit";

// Global app / PWA state. Non-serializable objects (the install prompt event,
// the waiting service worker) stay in src/pwa/pwa.js; only flags are stored here.
const appSlice = createSlice({
  name: "app",
  initialState: {
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    updateReady: false,
    offlineReady: false,
    canInstall: false,
    installed: false,
  },
  reducers: {
    setOnline(state, action) {
      state.online = action.payload;
    },
    setUpdateReady(state, action) {
      state.updateReady = action.payload;
    },
    setOfflineReady(state, action) {
      state.offlineReady = action.payload;
    },
    setCanInstall(state, action) {
      state.canInstall = action.payload;
    },
    setInstalled(state, action) {
      state.installed = action.payload;
      if (action.payload) state.canInstall = false;
    },
  },
  extraReducers: (builder) => {
    // any thunk that failed because there is no connection -> show "Offline"
    builder.addMatcher(isRejectedWithValue, (state, action) => {
      if (action.payload?.offline) state.online = false;
    });
  },
});

export const { setOnline, setUpdateReady, setOfflineReady, setCanInstall, setInstalled } = appSlice.actions;

export const selectOnline = (state) => state.app.online;
export const selectPwa = (state) => state.app;

export default appSlice.reducer;
