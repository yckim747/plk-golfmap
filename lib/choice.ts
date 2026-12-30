// 조건 고르기: 값마다 "보기"(only)와 "빼기"(not)를 따로 고른다.
// 보기를 고르면 그 값만 남고, 빼기를 고르면 그 값만 빠진다. 둘 다 비어 있으면 전체다.
export interface Choice<T extends string> { only: T[]; not: T[] }
export type ChoiceState = 'only' | 'not' | null;

export const choice = <T extends string>(only: T[] = [], not: T[] = []): Choice<T> => ({ only, not });
export const isChosen = (value: Choice<string>) => value.only.length > 0 || value.not.length > 0;
export const stateOf = <T extends string>(value: Choice<T>, option: T): ChoiceState => value.only.includes(option) ? 'only' : value.not.includes(option) ? 'not' : null;
// 버튼을 누를 때마다: 해제 → 보기 → 빼기 → 해제
export const nextState = (state: ChoiceState): ChoiceState => state === null ? 'only' : state === 'only' ? 'not' : null;

export function setChoice<T extends string>(value: Choice<T>, option: T, state: ChoiceState): Choice<T> {
  const without = (list: T[]) => list.filter((item) => item !== option);
  return { only: state === 'only' ? [...without(value.only), option] : without(value.only), not: state === 'not' ? [...without(value.not), option] : without(value.not) };
}

// 값을 모르는 곳(undefined)은 보기에는 들지 않고, 빼기에도 걸리지 않는다.
export const matchesChoice = <T extends string>(value: Choice<T>, actual: T | undefined): boolean => (!value.only.length || (actual !== undefined && value.only.includes(actual))) && !(actual !== undefined && value.not.includes(actual));
export const matchesState = (state: ChoiceState, actual: boolean): boolean => state === null || (state === 'only') === actual;
