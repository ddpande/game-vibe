// Which keys are down, by position (event.code). src/input.ts fills these from the keyboard, a check from the hook.

export const down = new Set<string>(), hit = new Set<string>();
export const pressed = (code: string): boolean => hit.has(code); // true for one step after the key goes down
