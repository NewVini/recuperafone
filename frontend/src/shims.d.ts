// Shim de tipos (não há @types/react offline). Mantém o typecheck do restante do código.
declare module 'react' {
  const React: any;
  export default React;
  export const useState: <T = any>(init?: T | (() => T)) => [T, (v: T | ((p: T) => T)) => void];
  export const useEffect: (fn: () => void | (() => void), deps?: any[]) => void;
  export const useLayoutEffect: (fn: () => void | (() => void), deps?: any[]) => void;
  export const useMemo: <T>(fn: () => T, deps: any[]) => T;
  export const useCallback: <T>(fn: T, deps: any[]) => T;
  export const useRef: <T = any>(v?: T) => { current: T };
  export const useContext: <T = any>(c: any) => T;
  export const createContext: <T = any>(v: T) => any;
  export const Fragment: any;
  export const useId: () => string;
  export type ReactNode = any;
  export type CSSProperties = Record<string, any>;
  export type KeyboardEvent = any;
}
declare module 'react/jsx-runtime' { export const jsx: any; export const jsxs: any; export const Fragment: any; }
declare module 'react-dom/client' { export const createRoot: (el: Element) => { render(n: any): void } }
declare namespace JSX { interface IntrinsicElements { [k: string]: any } interface Element {} interface ElementChildrenAttribute { children: {} } interface IntrinsicAttributes { key?: any } }
declare module 'react-dom' { export const createPortal: (n: any, el: Element) => any }
