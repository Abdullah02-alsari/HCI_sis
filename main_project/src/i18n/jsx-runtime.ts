import { jsx as originalJsx, jsxs as originalJsxs } from 'react/jsx-runtime';
import { LocalizedHost } from './LocalizedHost';
export { Fragment } from 'react/jsx-runtime';
export type { JSX } from 'react/jsx-runtime';

export const jsx: typeof originalJsx = (type, props, key) => typeof type === 'string'
  ? originalJsx(LocalizedHost, { element: type, elementProps: props }, key)
  : originalJsx(type, props, key);
export const jsxs: typeof originalJsxs = (type, props, key) => typeof type === 'string'
  ? originalJsxs(LocalizedHost, { element: type, elementProps: props }, key)
  : originalJsxs(type, props, key);
