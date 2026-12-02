# Immutable v1 audit support

`engine.ts` and `runner.ts` are copied byte-for-byte from commit `77e3d4aa34599ab16d3b016efa5cdfb10c7ce437`. Do not port campaign changes into them. They exist to reproduce first-region v1 audits and project stored v1 public replays. New experiments use the parent directory's v2 rules and explicit manifest. The campaign test checks the original 124-action final state SHA-256.
