import type {AllocationInput} from '../index.mjs';
type Mutable<T>=T extends readonly(infer U)[]?Mutable<U>[]:T extends object?{-readonly[K in keyof T]:Mutable<T[K]>}:T;
export function allocationFixture():Mutable<AllocationInput>;
