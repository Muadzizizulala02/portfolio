import "server-only";
import { cache } from "react";
import { getProfile } from "./repository";

// The layout, generateMetadata and the page all read the Profile within one request.
export const getCachedProfile = cache(getProfile);
