/**
 * Saving up to a given moment: filex says that the members are about to be
 * taken out of the session (its folder gets a new key), and whoever types goes
 * on until then. One save at the start would leave the rest of what they type
 * unsaved, and filex waits for a moment without unsaved changes.
 */
export interface SaveUntil {
  /** The moment, and the clock it is on. */
  end: number;
  now(): number;
  sleep(ms: number): Promise<void>;
  /** This page is still in the session and may write. */
  here(): boolean;
  /** Lets the editor hand over what it holds. */
  settle(): Promise<void>;
  /** There are changes no save has, and this member is the one who saves. */
  due(): boolean;
  save(): Promise<void>;
}

/** How often it is looked at. */
export const SAVE_UNTIL_EVERY_MS = 1000;

export async function saveUntil(o: SaveUntil): Promise<void> {
  while (o.here() && o.now() < o.end) {
    await o.settle();
    // A save that fails is tried again: the person was told why.
    if (o.here() && o.due()) await o.save().catch(() => {});
    await o.sleep(SAVE_UNTIL_EVERY_MS);
  }
}
