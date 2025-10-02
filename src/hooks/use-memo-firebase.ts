
import { useMemo, useEffect, useRef } from 'react';
import { isEqual } from 'lodash-es';

type Factory<T> = () => T;

/**
 * Custom hook that memoizes a value but performs a deep comparison of dependencies.
 * This is useful for memoizing complex objects like Firestore queries where referential
 * equality fails, preventing unnecessary re-renders and re-fetches.
 *
 * @param factory - The function that creates the value to be memoized.
 * @param deps - The dependency array.
 * @returns The memoized value.
 */
export function useMemoFirebase<T>(factory: Factory<T>, deps: readonly unknown[]): T {
  const previousDeps = useRef<readonly unknown[]>(deps);

  // useMemo's dependency array uses referential equality (Object.is), which is
  // not suitable for complex objects like Firestore queries. We need to perform
  // a deep comparison to see if the dependencies have actually changed.
  const dependenciesMatch = isEqual(previousDeps.current, deps);
  
  // We store the memoized value in a ref to persist it across renders.
  const memoizedValueRef = useRef<T>();

  if (!dependenciesMatch || memoizedValueRef.current === undefined) {
    // If dependencies have changed or it's the first render,
    // we re-run the factory and update our stored value and dependencies.
    memoizedValueRef.current = factory();
    previousDeps.current = deps;
  }

  // We return the stored, memoized value.
  return memoizedValueRef.current as T;
}
