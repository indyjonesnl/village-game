---
title: Performance
tags: [village-game, performance]
created: 2026-12-23
updated: 2026-12-23
status: active
type: permanent
---

# Performance

Measured on 2026-12-23 on the first computer (Linux, Wayland, 1920x1080) with `dev/fps.mjs`: split screen, two players, full first field. See [[2026-12-23-first-village-design]] for the targets and [[2026-12-23-first-village]] for the plan.

| Graphics chip | How Chrome ran | Normal screen speed | As fast as it can |
|---|---|---|---|
| Intel (built in) | ordinary window | 87 fps, no frame over 50 ms | about 110 to 130 fps |
| Nvidia RTX 5070 Laptop | without a window | 60 fps, the limit there | about 1270 fps |

Goal: 60 fps on this laptop, at least 30 fps on built-in graphics. Both are met.

**Ordinary Chrome uses the Intel chip here**, although the game asks for the fast one. That is fine for this version. Setting `__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia` did not change the choice, and forcing Vulkan or Nvidia's EGL library stopped a Chrome window from starting the game. The parents page shows which chip is in use. If a later version needs the Nvidia card, this has to be solved first.

Two views with a full field take about 135 draw calls; the budget is 300 (`e2e/performance.spec.ts`). When frames get slow, the game lowers shadows and sharpness by itself.
