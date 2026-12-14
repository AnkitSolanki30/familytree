import { createSlice, PayloadAction } from "@reduxjs/toolkit";

/** Cross-screen state only: signed-in user, my trees, selected tree + my permissions in it, search text. */
export interface CommonState {
  userProfile: any;
  trees: any[];
  currentTree: any;
  permissions: string[];
  searchText: string;
}

const initialState: CommonState = {
  userProfile: null,
  trees: [],
  currentTree: null,
  permissions: [],
  searchText: "",
};

const commonSlice = createSlice({
  name: "common",
  initialState,
  reducers: {
    setUserProfile: (state, action: PayloadAction<any>) => {
      state.userProfile = action.payload;
    },
    setTrees: (state, action: PayloadAction<any[]>) => {
      state.trees = action.payload || [];
    },
    setCurrentTree: (state, action: PayloadAction<{ tree: any; permissions: string[] } | null>) => {
      state.currentTree = action.payload?.tree ?? null;
      state.permissions = action.payload?.permissions ?? [];
    },
    setSearchText: (state, action: PayloadAction<string>) => {
      state.searchText = action.payload;
    },
    resetCommon: () => initialState,
  },
});

export const { setUserProfile, setTrees, setCurrentTree, setSearchText, resetCommon } = commonSlice.actions;
export default commonSlice.reducer;
