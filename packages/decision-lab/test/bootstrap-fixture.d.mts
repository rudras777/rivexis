import type {BootstrapInput} from '../index.mjs';
type Mutable<T>=T extends readonly(infer U)[]?Mutable<U>[]:T extends object?{-readonly[K in keyof T]:Mutable<T[K]>}:T;
export function bootstrapFixture():Mutable<BootstrapInput>;
export function bootstrapMaximumFixture():Mutable<BootstrapInput>;
