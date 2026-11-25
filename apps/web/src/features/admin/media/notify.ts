/**
 * Tells the owner what just happened. Pass an `undo` function when the change can be
 * reversed; the message then appears with an Undo button instead of a plain toast.
 */
export type Notify = (message: string, undo?: () => Promise<void>) => void;
