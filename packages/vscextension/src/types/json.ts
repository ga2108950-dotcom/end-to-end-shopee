/**
 * Shared JSON value type utilities duplicated for extension package.
 * (Future improvement: move to a dedicated shared package and import from there.)
 */

export type JSONPrimitive = string | number | boolean | null;
export type JSONValue = JSONPrimitive | JSONObject | JSONArray;

export interface JSONObject { [key: string]: JSONValue; }
export type JSONArray = JSONValue[];

export type ReadonlyJSONValue =
  | JSONPrimitive
  | { readonly [K in string]: ReadonlyJSONValue }
  | ReadonlyArray<ReadonlyJSONValue>;

export function isJSONValue(value: unknown): value is JSONValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJSONValue);
  }
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).every(isJSONValue);
  }
  return false;
}

export type DeepReadonly<T> = T extends (...args: unknown[]) => unknown
  ? T
  : T extends JSONPrimitive
    ? T
    : T extends Array<infer U>
      ? ReadonlyArray<DeepReadonly<U>>
      : T extends object
        ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
        : T;

export type JSONRecord = Record<string, JSONValue>;
