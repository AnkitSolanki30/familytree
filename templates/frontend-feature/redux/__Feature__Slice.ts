import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { PageMetaI } from "../../../utils/interface";

interface __Feature__State {
  meta: PageMetaI | null;
}

const initialState: __Feature__State = { meta: null };

const __feature__Slice = createSlice({
  name: "__feature__",
  initialState,
  reducers: {
    // Store paging meta ONLY when meta.currentPage === 1 (the API sends it on page 1 only).
    set__Feature__Meta: (state, action: PayloadAction<PageMetaI>) => {
      if (action.payload?.currentPage === 1) state.meta = action.payload;
    },
  },
});

export const { set__Feature__Meta } = __feature__Slice.actions;
export default __feature__Slice.reducer;
