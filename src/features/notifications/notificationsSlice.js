import { createSlice, isAnyOf } from "@reduxjs/toolkit";
import { createBook, deleteBook, updateBook } from "../books/booksSlice";

// Toasts after mutations. Thunk args can carry successMessage / errorMessage.
let nextId = 1;

const mutationFulfilled = isAnyOf(createBook.fulfilled, updateBook.fulfilled, deleteBook.fulfilled);
const mutationRejected = isAnyOf(createBook.rejected, updateBook.rejected, deleteBook.rejected);

const notificationsSlice = createSlice({
  name: "notifications",
  initialState: { toast: null }, // { id, type: "success" | "error", text }
  reducers: {
    showToast: {
      reducer(state, action) {
        state.toast = action.payload;
      },
      prepare: (type, text) => ({ payload: { id: nextId++, type, text } }),
    },
    hideToast(state, action) {
      if (!action.payload || state.toast?.id === action.payload) state.toast = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(mutationFulfilled, (state, action) => {
        const text = action.meta.arg.successMessage;
        if (text) state.toast = { id: nextId++, type: "success", text };
      })
      .addMatcher(mutationRejected, (state, action) => {
        const text = action.meta.arg.errorMessage || "Request failed";
        state.toast = { id: nextId++, type: "error", text: `${text}: ${action.error.message}` };
      });
  },
});

export const { showToast, hideToast } = notificationsSlice.actions;
export const selectToast = (state) => state.notifications.toast;
export default notificationsSlice.reducer;
