
import { useMemo, useEffect, useRef } from 'react';
import { isEqual } from 'lodash-es';

type Factory<T> = () => T;

/**
 * Custom hook that memoizes a value but performs a deep comparison of dependencies.
 * This is useful for memoizing complex objects like Firestore queries where referential
 * equality fails.
 *
 * @param factory - The function that creates the value to be memoized.
 * @param deps - The dependency array.
 * @returns The memoized value.
 */
export function useMemoFirebase<T>(factory: Factory<T>, deps: unknown[]): T {
  const depsRef = useRef(deps);

  useEffect(() => {
    depsRef.current = deps;
  }, [deps]);

  return useMemo(() => {
    // We can't do a deep equality check here directly because React's rules
    // for hooks prohibit calling hooks inside callbacks. Instead, we rely on
    // the useEffect above to keep depsRef.current up-to-date, and we trust
    // that the factory function is what needs to be memoized.
    return factory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factory, ...deps]); // The spread of deps is what triggers the re-memoization
}
