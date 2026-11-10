import { jsx as originalJsx, jsxs as originalJsxs } from 'react/jsx-runtime';
import { LocalizedHost } from './LocalizedHost';
import { Children } from 'react';
import type { ReactNode } from 'react';
export { Fragment } from 'react/jsx-runtime';
export type { JSX } from 'react/jsx-runtime';

const localizedProps = (props: unknown) => props && typeof props === 'object'
  ? { ...(props as Record<string, unknown>), children: Children.toArray((props as { children?: ReactNode }).children) }
  : props;

export const jsx: typeof originalJsx = (type, props, key) => typeof type === 'string'
  ? originalJsx(LocalizedHost, { element: type, elementProps: localizedProps(props) }, key)
  : originalJsx(type, props, key);
export const jsxs: typeof originalJsxs = (type, props, key) => typeof type === 'string'
  ? originalJsxs(LocalizedHost, { element: type, elementProps: localizedProps(props) }, key)
  : originalJsxs(type, props, key);
