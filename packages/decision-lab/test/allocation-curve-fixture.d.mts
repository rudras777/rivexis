import type {AllocationCurveInput} from '../index.mjs';
type Mutable<T>=T extends readonly(infer U)[]?Mutable<U>[]:T extends object?{-readonly[K in keyof T]:Mutable<T[K]>}:T;
export function allocationCurveFixture():Mutable<AllocationCurveInput>;
export function allocationCurveMaximumFixture():Mutable<AllocationCurveInput>;
