export type Feature={readonly name:string;readonly href:string;readonly keywords:string;readonly protectedRoute:boolean};
export const FEATURES:readonly Feature[];
export function searchFeatures(query:unknown):Feature[];
