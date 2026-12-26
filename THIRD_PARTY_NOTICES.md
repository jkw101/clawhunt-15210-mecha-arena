# Third-Party Notices & Asset Provenance

## 1. Original Code & Procedural Asset Provenance

All source code, 60Hz combat frame-data tables, AI behavior logic, verification tests, mutation scripts, playtest rubrics, Three.js procedural mecha/arena geometries, PBR material definitions, and WebAudio synthesized sound routines in this repository (`starter/`, `solution/`, `verifier/`, and root documentation) are **100% original works** created specifically for the **Mecha Arena** benchmark.

- **3D Models & Textures**: Zero external `.glb`, `.gltf`, `.fbx`, `.obj`, `.png`, or `.jpg` third-party assets are bundled or fetched over the network. All 3D fighter rigs (`VANGUARD-01` and `NEMESIS-09`), arena structures, lighting, shields, and particle effects are generated procedurally in TypeScript via `three@0.172.0` primitives (`BoxGeometry`, `CylinderGeometry`, `OctahedronGeometry`, `PlaneGeometry`, `RingGeometry`, `MeshStandardMaterial`, `MeshBasicMaterial`).
- **Audio Effects**: Zero external `.mp3`, `.wav`, or `.ogg` audio files are used. All combat sound effects (impacts, blocks, timed parry chime, dash thrusters, overdrive beam, and K.O. cue) are synthesized procedurally at runtime via browser `AudioContext` oscillators and noise buffers with silent headless fallback.
- **Data Hygiene**: Contains zero production data, zero API keys or credentials, zero personal information (PII), and zero proprietary or restricted third-party content.
- **License Grant**: Released under the [MIT License](./LICENSE), explicitly authorizing AI model training, evaluation, benchmarking, modification, and redistribution.

---

## 2. Open-Source Runtime & Development Dependencies

All npm dependencies declared in `starter/package.json`, `solution/package.json`, and `verifier/package.json` are permissive open-source packages licensed under the **MIT License**:

| Package | Pinned Version | Scope | License | Upstream Repository |
| :--- | :--- | :--- | :--- | :--- |
| `three` | `0.172.0` | `starter`, `solution` | MIT | https://github.com/mrdoob/three.js |
| `@types/three` | `0.172.0` | `starter`, `solution` | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| `vite` | `6.2.0` | `starter`, `solution`, `verifier` | MIT | https://github.com/vitejs/vite |
| `typescript` | `5.8.2` | `starter`, `solution`, `verifier` | Apache-2.0 | https://github.com/microsoft/TypeScript |
| `vitest` | `3.0.9` | `verifier` | MIT | https://github.com/vitest-dev/vitest |

### Summary of Third-Party License Compatibility
- `three`, `@types/three`, `vite`, and `vitest` are distributed under the **MIT License**.
- `typescript` (compiler/typechecker devDependency only; not bundled in runtime output) is distributed under the **Apache License 2.0**.
- No GPL, AGPL, LGPL, CC-BY-NC, or proprietary dependencies are used anywhere in this repository.
