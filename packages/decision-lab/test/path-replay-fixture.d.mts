import type {PathReplayInput} from '../index.mjs';
type Mutable<T>=T extends readonly(infer U)[]?Mutable<U>[]:T extends object?{-readonly[K in keyof T]:Mutable<T[K]>}:T;
export function replayFixture():Mutable<PathReplayInput>;
