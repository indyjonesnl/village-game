# Village Game

A cosy 3D village for one or two young players, in the browser. Grow things, sell them, get ideas, and make a place where everyone wants to live. Once a new neighbour moves in, there are chickens, bunnies and capybaras too, and fences to build your own meadow. The gardener's cart sells benches, swings, lights and more to decorate the village. The children's house can be entered and furnished: sofas, lamps, a piano, wallpaper and floors, and two bedrooms to earn. Villagers become friends: say hello, give presents and grant their wishes, and they start to help. Good friends bring a baker to the village, who turns wheat, eggs and fruit into bread, cakes and pizza. A path leads to the beach, with shells to pick up and fish to catch, and a museum shows one of each. Another path leads to the forest, with mushrooms, berries, logs that fall out of the trees and insects to catch with a net. Beyond the forest idea lie the mountains, with rocks to open, gems and fossils to find, and a friendly cave with a mine cart. In the workshop, a smith turns wood and stone into helpers: a large sprinkler, a feeder and a cart that collects ripe crops. A cable car goes up to the snow, with sledges, snowmen, a frozen lake and a hot spring, and with a penguin and an arctic fox who come home with children who feed them on three days. A boat sails to an island with fruit in the palms, a parrot and a turtle, and a lagoon to dive in, with corals, pearls and an old chest. At the flower shop there are flowers to plant anywhere on the grass, where colours mix like paint, and at school there are four little games that grow with each child. Children walk into the museum, where everything they gave is on show in six rooms, and into the school, where every game has its own corner. The shops can be entered too: the seed shop has a bargain every day, bread bakes in the baker's oven and can be eaten at a table with friends, and the flower shop shows which colours mix. The year turns while children play: five days of spring, summer, autumn and winter, each with its own look and with crops that grow extra well. Every season ends with a festival: an egg hunt, fireworks, harvest soup or a tree full of lights. Each character has their own backpack, coins, colour and mark: small flags and fence posts show whose is whose, and a chest beside the front door is for sharing. Behind a gate every character also has a farm of their own, with a field and a house that grow, and colours to choose for the roof, the door, the fence and more. Nothing can go wrong: playing well only gives extra.

No reading needed, no accounts, no ads, no purchases, and nothing is sent anywhere.

## Play

Press the **Do** button to start. A second player joins at any time by pressing Do on another controller or the other half of the keyboard; the screen then splits.

| | Xbox controller | Keyboard, player 1 | Keyboard, player 2 |
|---|---|---|---|
| Walk | Left stick or D-pad | W A S D | Arrow keys |
| **Do** (plant, water, pick, talk, open) | A | E | Enter |
| Hop, or go back in a menu | B | Space | Right Shift |
| Choose what to hold | LB / RB | Q / R | , / . |
| Pause | Menu | Esc | Esc |

The picture above your character shows what Do will do. Every menu has a back button that shows its key.

These are the usual keys. **Buttons** on the title screen or in the pause menu shows them all, and lets you change the keys of both players: choose one and press the new key. If that key was in use, the two swap. Controller buttons are fixed.

## Put it on the desktop or taskbar

Open the game in Chrome, Edge or Brave and choose **Install** in the address bar (or menu > Cast, save and share > Install page as app). It then has its own icon and window. After the first visit it also works without internet. A new version is used the next time the game is opened.

**No sound?** In a browser tab, sound may stay off until a key or the mouse is used once; a controller button may not count.

## Saving

The game saves by itself, in this browser on this computer. Clearing the browser's site data also clears the villages. To keep a copy or move a village to another computer: title screen > **parents** button > **Save a copy**, and **Open a copy** on the other computer.

Names of characters are optional and stay on the computer.

## Develop

Needs Node 24 or newer.

```sh
npm install
npm run dev          # play while changing things
npm test             # rules, saving, input, menus
npx playwright install chromium
npm run test:e2e     # the real game in a browser
npm run build        # makes dist/
```

- `src/data`: prices, times, the Idea Tree, the map, clothes and texts. Tune the game here.
- `src/sim`: the rules. No browser or drawing code; everything is tested without graphics.
- `src/render`, `src/ui`, `src/audio`, `src/input`, `src/save`: what you see, hear, press and keep.
- `dev/`: a character sheet, screenshots and a speed measurement.

All shapes, pictures and sounds are made by code in this repository.

## Publish

A push to `main` runs all tests and then publishes to GitHub Pages (repository settings > Pages > source: **GitHub Actions**). The game expects the address to end in `/village-game/`.
