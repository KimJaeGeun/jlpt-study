import { createAccountRequests } from "./account-requests.js";

export const suggestionPagePath = page => `?page=${page}`;
export const createSuggestionRequests = (token, onUnauthorized) =>
  createAccountRequests("suggestions", token, onUnauthorized);
