declare namespace TSHelpers {
  type Prettify<T> = {
    [K in keyof T]: T[K]
  } & {}

  type DeepReadonly<T> = T extends (...args: any[]) => any
    ? T
    : T extends [...any] | object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T

  type ValueTypesOf<T> = NonNullable<T[keyof T]>

  // foo_bar_baz -> fooBarBaz
  type SnakeToCamelCase<S extends string> = S extends `${infer Head}_${infer Tail}`
    ? `${Head}${Capitalize<SnakeToCamelCase<Tail>>}`
    : S

  type ToNumber<S> = S extends `${infer N extends number}` ? N : never

  type Number1to9 = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  type Number0to9 = 0 | Number1to9
  type Number10to99 = ToNumber<`${Number1to9}${Number0to9}`>
  type Number1to99 = Number1to9 | Number10to99
  type Number0to99 = Number0to9 | Number10to99
}
