# Add a new raid

A new raid needs one new entry in [`shared/src/game-data/raids.ts`](../shared/src/game-data/raids.ts):

- `id`: a short name that never changes, such as `hyjal-summit`
- `name` and `size`: what officers see, and how many people it takes
- `softres`: what Raid-Helper calls the raid when it makes a softres.it sheet. The create-event call
  in [its documentation](https://raid-helper.xyz/documentation/api) lists the names. Use `null` until
  it has one. The signup still posts, and the raid page asks for a sheet link.
- `targets`: the usual tanks and healers. Officers can change these in **Settings**.

Then list what drops there in [`shared/src/game-data/items.ts`](../shared/src/game-data/items.ts), under
the same `id`: the item number from its Wowhead link, and its name. Loot history uses the list to
tell raids apart and to suggest items when one is added by hand. It may be incomplete, because names
come from Wowhead.

After the change is merged and online:

1. Open **Weekly raids**, select **Change** on Tuesday, choose the new raid and save. Do the same for
   Thursday.
2. Raid nights that are already posted stay as they are.

If the new raid needs people for certain jobs, such as interrupts, add them under **Job lists** and turn
them on. That needs no change to the code. What each class can do is in
[`shared/src/game-data/abilities.ts`](../shared/src/game-data/abilities.ts).

To run the old and the new raid in the same week, add another weekly raid instead. Keep old raids in
the list, because earlier raid nights still use them.
